"""
SmartHome Node Flasher - Modern Desktop GUI Studio
Provides:
  1. Quick selection of pre-packaged & custom firmware binaries
  2. One-click "Clean Install" (Full chip erase + Firmware + LittleFS)
  3. Selective flashing: Firmware-only, LittleFS-only, Clean Install, or Chip Erase
  4. Real-time progress bar, streaming console logs, and integrated Serial Monitor
"""

import os
import re
import sys
import queue
import threading
from pathlib import Path
from typing import Optional, List, Dict, Tuple

import tkinter as tk
from tkinter import ttk, filedialog, messagebox

# Add local directory to python path
sys.path.insert(0, str(Path(__file__).resolve().parent))

from flasher_backend import (
    list_com_ports,
    find_workspace_binaries,
    get_available_packages,
    detect_chip,
    reset_device,
    FlasherRunner,
    BOARD_PROFILES,
    BoardProfile,
    FirmwarePackage,
    PortInfo,
    ChipInfo,
)
from serial_monitor import SerialMonitor


class ModernFlasherApp(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("⚡ SmartHome Node Flasher & Serial Studio")
        self.geometry("1020x820")
        self.minsize(920, 720)

        # Runner & Monitor engines
        self.runner = FlasherRunner()
        self.monitor = SerialMonitor(
            on_data=self._on_serial_data,
            on_status=self._on_serial_status,
        )

        # Thread queue for UI updates
        self.ui_queue: queue.Queue = queue.Queue()

        # Discovered packages & binaries cache
        self.packages: List[FirmwarePackage] = get_available_packages()
        self.current_pkg: Optional[FirmwarePackage] = self.packages[0] if self.packages else None

        # Setup GUI styling & widgets
        self._setup_styles()
        self._build_ui()

        # Populate initial values
        self.refresh_ports()
        self._populate_packages_combo()

        # Start periodic queue processor
        self.after(50, self._process_ui_queue)

        # Graceful exit
        self.protocol("WM_DELETE_WINDOW", self._on_close)

    def _setup_styles(self):
        """Configure modern dark/slate styling."""
        self.style = ttk.Style(self)
        try:
            self.style.theme_use("clam")
        except Exception:
            pass

        self.c_bg = "#161b22"
        self.c_card = "#21262d"
        self.c_card_inner = "#1c2128"
        self.c_border = "#30363d"
        self.c_fg = "#e6edf3"
        self.c_fg_dim = "#8b949e"
        self.c_accent = "#1f6feb"
        self.c_green = "#238636"
        self.c_green_hover = "#2ea44f"
        self.c_red = "#da3633"
        self.c_cyan = "#58a6ff"
        self.c_term_bg = "#0d1117"
        self.c_term_fg = "#5af78e"

        self.configure(bg=self.c_bg)

        # Style TTK widgets
        self.style.configure(".", background=self.c_bg, foreground=self.c_fg)
        self.style.configure("TNotebook", background=self.c_bg, borderwidth=0)
        self.style.configure(
            "TNotebook.Tab",
            background="#21262d",
            foreground="#8b949e",
            padding=[20, 10],
            font=("Segoe UI", 10, "bold"),
        )
        self.style.map(
            "TNotebook.Tab",
            background=[("selected", self.c_accent)],
            foreground=[("selected", "#ffffff")],
        )
        self.style.configure("Horizontal.TProgressbar", thickness=14, troughcolor="#0d1117", background="#58a6ff")

    def _build_ui(self):
        # Header banner
        header = tk.Frame(self, bg="#0d1117", height=54)
        header.pack(fill="x", side="top")

        h_title = tk.Label(
            header,
            text="⚡ SmartHome Unified Node Flasher",
            font=("Segoe UI", 14, "bold"),
            bg="#0d1117",
            fg=self.c_cyan,
            padx=16,
            pady=10,
        )
        h_title.pack(side="left")

        h_sub = tk.Label(
            header,
            text="Clean Firmware, LittleFS & Serial Studio for ESP8266 & ESP32",
            font=("Segoe UI", 9),
            bg="#0d1117",
            fg=self.c_fg_dim,
            pady=10,
        )
        h_sub.pack(side="left")

        # Main Notebook
        self.notebook = ttk.Notebook(self)
        self.notebook.pack(fill="both", expand=True, padx=12, pady=8)

        # Tab 1: Flasher Studio
        self.tab_flasher = tk.Frame(self.notebook, bg=self.c_bg)
        self.notebook.add(self.tab_flasher, text="   ⚡ Flash & Clean Firmware   ")

        # Tab 2: Interactive Serial Monitor
        self.tab_monitor = tk.Frame(self.notebook, bg=self.c_bg)
        self.notebook.add(self.tab_monitor, text="   📟 Serial Terminal Monitor   ")

        self._build_flasher_tab()
        self._build_monitor_tab()

    def _build_flasher_tab(self):
        paned = tk.PanedWindow(self.tab_flasher, orient="horizontal", bg=self.c_bg, sashwidth=4, bd=0)
        paned.pack(fill="both", expand=True, padx=4, pady=4)

        # Left Column: Controls & Configuration
        left_container = tk.Frame(paned, bg=self.c_bg)
        # Right Column: Live Terminal Log
        right_container = tk.Frame(paned, bg=self.c_bg)

        paned.add(left_container, minsize=520, width=540)
        paned.add(right_container, minsize=380, width=440)

        # Scrollable Left Frame for easy responsiveness
        canvas = tk.Canvas(left_container, bg=self.c_bg, highlightthickness=0)
        scrollbar = tk.Scrollbar(left_container, orient="vertical", command=canvas.yview)
        scrollable_frame = tk.Frame(canvas, bg=self.c_bg)

        scrollable_frame.bind(
            "<Configure>",
            lambda e: canvas.configure(scrollregion=canvas.bbox("all")),
        )
        canvas.create_window((0, 0), window=scrollable_frame, anchor="nw", width=520)
        canvas.configure(yscrollcommand=scrollbar.set)

        canvas.pack(side="left", fill="both", expand=True)
        scrollbar.pack(side="right", fill="y")

        # ----------------- SECTION 1: SERIAL COM PORT -----------------
        port_card = tk.LabelFrame(
            scrollable_frame,
            text=" 1. Serial COM Port & Target Connection ",
            bg=self.c_card,
            fg=self.c_cyan,
            font=("Segoe UI", 10, "bold"),
            padx=12,
            pady=8,
        )
        port_card.pack(fill="x", pady=4, padx=4)

        p_row = tk.Frame(port_card, bg=self.c_card)
        p_row.pack(fill="x", pady=2)

        tk.Label(p_row, text="COM Port:", bg=self.c_card, fg=self.c_fg, font=("Segoe UI", 9, "bold")).pack(side="left")
        self.var_port = tk.StringVar()
        self.combo_port = ttk.Combobox(p_row, textvariable=self.var_port, state="readonly", width=22)
        self.combo_port.pack(side="left", padx=6, fill="x", expand=True)

        btn_refresh = tk.Button(
            p_row,
            text="🔄 Refresh",
            bg="#30363d",
            fg=self.c_fg,
            relief="flat",
            activebackground=self.c_accent,
            activeforeground="#fff",
            font=("Segoe UI", 9),
            command=self.refresh_ports,
        )
        btn_refresh.pack(side="left", padx=2)

        self.btn_detect = tk.Button(
            p_row,
            text="🔍 Detect Chip",
            bg="#238636",
            fg="#ffffff",
            relief="flat",
            activebackground="#2ea44f",
            activeforeground="#fff",
            font=("Segoe UI", 9, "bold"),
            command=self._on_detect_chip,
        )
        self.btn_detect.pack(side="left", padx=2)

        # Chip Info Badge
        self.badge_chip = tk.Label(
            port_card,
            text="Select port and click 'Detect Chip' to verify ESP connection.",
            bg=self.c_card_inner,
            fg=self.c_fg_dim,
            font=("Segoe UI", 8),
            justify="left",
            wraplength=480,
            padx=8,
            pady=6,
            relief="flat",
        )
        self.badge_chip.pack(fill="x", pady=4)

        # ----------------- SECTION 2: CHOOSE FIRMWARE PACKAGE -----------------
        pkg_card = tk.LabelFrame(
            scrollable_frame,
            text=" 2. Choose Firmware & Filesystem ",
            bg=self.c_card,
            fg=self.c_cyan,
            font=("Segoe UI", 10, "bold"),
            padx=12,
            pady=8,
        )
        pkg_card.pack(fill="x", pady=6, padx=4)

        # Package Dropdown Selector
        tk.Label(
            pkg_card,
            text="Pre-Packaged Firmware & Filesystem:",
            bg=self.c_card,
            fg=self.c_fg,
            font=("Segoe UI", 9, "bold"),
        ).pack(anchor="w")

        self.var_pkg_title = tk.StringVar()
        self.combo_packages = ttk.Combobox(
            pkg_card,
            textvariable=self.var_pkg_title,
            state="readonly",
            font=("Segoe UI", 9),
        )
        self.combo_packages.pack(fill="x", pady=4)
        self.combo_packages.bind("<<ComboboxSelected>>", self._on_package_selected)

        self.lbl_pkg_desc = tk.Label(
            pkg_card,
            text="Select a firmware build above to load binaries automatically.",
            bg=self.c_card,
            fg=self.c_fg_dim,
            font=("Segoe UI", 8),
            justify="left",
            wraplength=480,
        )
        self.lbl_pkg_desc.pack(anchor="w", pady=2)

        # Inner Card: File Details
        file_box = tk.Frame(pkg_card, bg=self.c_card_inner, padx=8, pady=8)
        file_box.pack(fill="x", pady=6)

        # Firmware binary row
        f_row1 = tk.Frame(file_box, bg=self.c_card_inner)
        f_row1.pack(fill="x", pady=3)
        tk.Label(f_row1, text="Firmware .bin:", bg=self.c_card_inner, fg=self.c_fg, width=13, anchor="w", font=("Segoe UI", 8, "bold")).pack(side="left")
        self.var_fw_path = tk.StringVar()
        self.ent_fw = tk.Entry(f_row1, textvariable=self.var_fw_path, bg="#0d1117", fg=self.c_fg, insertbackground="#fff", bd=1)
        self.ent_fw.pack(side="left", fill="x", expand=True, padx=4)

        btn_browse_fw = tk.Button(
            f_row1,
            text="Browse...",
            bg="#30363d",
            fg=self.c_fg,
            font=("Segoe UI", 8),
            relief="flat",
            command=self._browse_fw,
        )
        btn_browse_fw.pack(side="left", padx=2)

        tk.Label(f_row1, text="@", bg=self.c_card_inner, fg=self.c_fg_dim).pack(side="left", padx=2)
        self.var_fw_offset = tk.StringVar(value="0x00000")
        self.ent_fw_offset = tk.Entry(f_row1, textvariable=self.var_fw_offset, width=9, bg="#0d1117", fg=self.c_fg, bd=1)
        self.ent_fw_offset.pack(side="left", padx=2)

        self.lbl_fw_meta = tk.Label(file_box, text="Size: -", bg=self.c_card_inner, fg=self.c_fg_dim, font=("Segoe UI", 8))
        self.lbl_fw_meta.pack(anchor="w", padx=100)

        # LittleFS binary row
        f_row2 = tk.Frame(file_box, bg=self.c_card_inner)
        f_row2.pack(fill="x", pady=3)
        self.var_enable_fs = tk.BooleanVar(value=True)
        self.chk_fs = tk.Checkbutton(
            f_row2,
            text="LittleFS .bin:",
            variable=self.var_enable_fs,
            bg=self.c_card_inner,
            fg=self.c_fg,
            selectcolor=self.c_card_inner,
            activebackground=self.c_card_inner,
            width=12,
            anchor="w",
            font=("Segoe UI", 8, "bold"),
            command=self._toggle_fs_enable,
        )
        self.chk_fs.pack(side="left")

        self.var_fs_path = tk.StringVar()
        self.ent_fs = tk.Entry(f_row2, textvariable=self.var_fs_path, bg="#0d1117", fg=self.c_fg, insertbackground="#fff", bd=1)
        self.ent_fs.pack(side="left", fill="x", expand=True, padx=4)

        self.btn_browse_fs = tk.Button(
            f_row2,
            text="Browse...",
            bg="#30363d",
            fg=self.c_fg,
            font=("Segoe UI", 8),
            relief="flat",
            command=self._browse_fs,
        )
        self.btn_browse_fs.pack(side="left", padx=2)

        tk.Label(f_row2, text="@", bg=self.c_card_inner, fg=self.c_fg_dim).pack(side="left", padx=2)
        self.var_fs_offset = tk.StringVar(value="0x200000")
        self.ent_fs_offset = tk.Entry(f_row2, textvariable=self.var_fs_offset, width=9, bg="#0d1117", fg=self.c_fg, bd=1)
        self.ent_fs_offset.pack(side="left", padx=2)

        self.lbl_fs_meta = tk.Label(file_box, text="Size: - (Contains /data Web Dashboard & Config store)", bg=self.c_card_inner, fg=self.c_fg_dim, font=("Segoe UI", 8))
        self.lbl_fs_meta.pack(anchor="w", padx=100)

        # ----------------- SECTION 3: FLASHING MODE -----------------
        mode_card = tk.LabelFrame(
            scrollable_frame,
            text=" 3. Choose Flashing Operation & Clean Install ",
            bg=self.c_card,
            fg=self.c_cyan,
            font=("Segoe UI", 10, "bold"),
            padx=12,
            pady=8,
        )
        mode_card.pack(fill="x", pady=6, padx=4)

        self.var_flash_action = tk.StringVar(value="clean")

        # Mode Options Radio Buttons
        modes = [
            (
                "clean",
                "🌟 Clean Install (Erase Entire Chip + Flash Firmware + LittleFS)",
                "Full wipe: erases all flash memory first, then writes fresh firmware and LittleFS.\nRecommended to fix corrupted LittleFS, stale Wi-Fi configs, or old tokens.",
                "#58a6ff",
            ),
            (
                "standard",
                "⚡ Standard Flash (Firmware + LittleFS)",
                "Writes firmware and LittleFS without full chip wipe. Faster flashing.",
                "#e6edf3",
            ),
            (
                "fw_only",
                "🚀 Firmware Only (Update Code at 0x0)",
                "Updates application firmware only. Keeps existing LittleFS files, WiFi keys, and device configs intact.",
                "#e6edf3",
            ),
            (
                "fs_only",
                "📁 Filesystem Only (Update LittleFS WebUI at 0x200000)",
                "Uploads only the /data Web Dashboard and filesystem. Firmware remains untouched.",
                "#e6edf3",
            ),
            (
                "erase_only",
                "🧹 Factory Wipe (Erase Flash Memory Only)",
                "Wipes the entire flash memory clean. Useful for decommissioning or fresh start.",
                "#f85149",
            ),
        ]

        for val, title, desc, col in modes:
            m_frame = tk.Frame(mode_card, bg=self.c_card, pady=3)
            m_frame.pack(fill="x")

            rb = tk.Radiobutton(
                m_frame,
                text=title,
                value=val,
                variable=self.var_flash_action,
                bg=self.c_card,
                fg=col,
                selectcolor=self.c_card_inner,
                activebackground=self.c_card,
                activeforeground=col,
                font=("Segoe UI", 9, "bold"),
                command=self._on_action_mode_changed,
            )
            rb.pack(anchor="w")

            tk.Label(
                m_frame,
                text=desc,
                bg=self.c_card,
                fg=self.c_fg_dim,
                font=("Segoe UI", 8),
                justify="left",
                wraplength=480,
            ).pack(anchor="w", padx=24)

        # ----------------- SECTION 4: HARDWARE OPTIONS -----------------
        hw_card = tk.LabelFrame(
            scrollable_frame,
            text=" 4. Flashing Parameters ",
            bg=self.c_card,
            fg=self.c_cyan,
            font=("Segoe UI", 10, "bold"),
            padx=12,
            pady=6,
        )
        hw_card.pack(fill="x", pady=6, padx=4)

        hw_row = tk.Frame(hw_card, bg=self.c_card)
        hw_row.pack(fill="x", pady=2)

        tk.Label(hw_row, text="Baud Rate:", bg=self.c_card, fg=self.c_fg).pack(side="left")
        self.var_baud = tk.StringVar(value="921600")
        self.combo_baud = ttk.Combobox(
            hw_row,
            textvariable=self.var_baud,
            values=["921600", "460800", "230400", "115200"],
            state="readonly",
            width=8,
        )
        self.combo_baud.pack(side="left", padx=4)

        tk.Label(hw_row, text="Flash Mode:", bg=self.c_card, fg=self.c_fg).pack(side="left", padx=6)
        self.var_mode = tk.StringVar(value="dio")
        self.combo_mode = ttk.Combobox(
            hw_row,
            textvariable=self.var_mode,
            values=["dio", "dout", "qio", "keep"],
            state="readonly",
            width=6,
        )
        self.combo_mode.pack(side="left", padx=2)

        self.var_auto_mon = tk.BooleanVar(value=True)
        chk_auto = tk.Checkbutton(
            hw_row,
            text="Open Serial Monitor after flash",
            variable=self.var_auto_mon,
            bg=self.c_card,
            fg=self.c_fg,
            selectcolor=self.c_card,
            activebackground=self.c_card,
            font=("Segoe UI", 8),
        )
        chk_auto.pack(side="right")

        # ----------------- SECTION 5: ACTION BUTTONS & PROGRESS -----------------
        act_card = tk.Frame(scrollable_frame, bg=self.c_bg)
        act_card.pack(fill="x", pady=8, padx=4)

        btn_row = tk.Frame(act_card, bg=self.c_bg)
        btn_row.pack(fill="x", pady=2)

        self.btn_flash = tk.Button(
            btn_row,
            text="⚡ START CLEAN FLASH",
            bg="#238636",
            fg="#ffffff",
            font=("Segoe UI", 12, "bold"),
            relief="flat",
            activebackground="#2ea44f",
            activeforeground="#ffffff",
            padx=18,
            pady=10,
            command=self._on_execute_click,
        )
        self.btn_flash.pack(side="left", fill="x", expand=True, padx=2)

        self.btn_reset = tk.Button(
            btn_row,
            text="🔄 Pulse RTS",
            bg="#30363d",
            fg=self.c_fg,
            font=("Segoe UI", 10),
            relief="flat",
            padx=12,
            pady=10,
            command=self._on_reset_click,
        )
        self.btn_reset.pack(side="left", padx=3)

        self.btn_abort = tk.Button(
            btn_row,
            text="⏹ Abort",
            bg="#484f58",
            fg="#ffffff",
            font=("Segoe UI", 10),
            relief="flat",
            state="disabled",
            padx=10,
            pady=10,
            command=self._on_abort_click,
        )
        self.btn_abort.pack(side="left", padx=2)

        # Progress bar
        self.prog_bar = ttk.Progressbar(act_card, orient="horizontal", mode="determinate")
        self.prog_bar.pack(fill="x", pady=4)

        self.lbl_status = tk.Label(
            act_card,
            text="Status: Ready",
            font=("Segoe UI", 9, "bold"),
            bg=self.c_bg,
            fg=self.c_cyan,
            anchor="w",
        )
        self.lbl_status.pack(fill="x")

        # ----------------- RIGHT COLUMN: LIVE LOG TERMINAL -----------------
        log_card = tk.LabelFrame(
            right_container,
            text=" 📋 Flasher Console Log ",
            bg=self.c_card,
            fg=self.c_cyan,
            font=("Segoe UI", 10, "bold"),
            padx=8,
            pady=6,
        )
        log_card.pack(fill="both", expand=True, pady=4)

        log_ctrl = tk.Frame(log_card, bg=self.c_card)
        log_ctrl.pack(fill="x", pady=2)

        btn_clear = tk.Button(
            log_ctrl,
            text="Clear Log",
            bg="#30363d",
            fg=self.c_fg,
            font=("Segoe UI", 8),
            relief="flat",
            command=lambda: self.txt_log.delete("1.0", tk.END),
        )
        btn_clear.pack(side="right", padx=2)

        btn_copy = tk.Button(
            log_ctrl,
            text="Copy Log",
            bg="#30363d",
            fg=self.c_fg,
            font=("Segoe UI", 8),
            relief="flat",
            command=self._copy_log,
        )
        btn_copy.pack(side="right", padx=2)

        self.txt_log = tk.Text(
            log_card,
            bg=self.c_term_bg,
            fg="#abb2bf",
            insertbackground="#fff",
            font=("Consolas", 9),
            wrap="word",
            bd=0,
            padx=8,
            pady=8,
        )
        scroll_log = tk.Scrollbar(log_card, command=self.txt_log.yview)
        self.txt_log.configure(yscrollcommand=scroll_log.set)
        scroll_log.pack(side="right", fill="y")
        self.txt_log.pack(side="left", fill="both", expand=True)

        self.txt_log.tag_configure("success", foreground="#98c379")
        self.txt_log.tag_configure("error", foreground="#e06c75")
        self.txt_log.tag_configure("info", foreground="#61afef")

    def _build_monitor_tab(self):
        ctrl_bar = tk.Frame(self.tab_monitor, bg=self.c_card, padx=10, pady=8)
        ctrl_bar.pack(fill="x", padx=4, pady=4)

        tk.Label(ctrl_bar, text="COM Port:", bg=self.c_card, fg=self.c_fg).pack(side="left")
        self.var_mon_port = tk.StringVar()
        self.combo_mon_port = ttk.Combobox(ctrl_bar, textvariable=self.var_mon_port, state="readonly", width=14)
        self.combo_mon_port.pack(side="left", padx=4)

        tk.Label(ctrl_bar, text="Baud:", bg=self.c_card, fg=self.c_fg).pack(side="left", padx=4)
        self.var_mon_baud = tk.StringVar(value="115200")
        self.combo_mon_baud = ttk.Combobox(
            ctrl_bar,
            textvariable=self.var_mon_baud,
            values=["115200", "74880", "9600", "57600", "230400"],
            state="readonly",
            width=8,
        )
        self.combo_mon_baud.pack(side="left", padx=4)

        self.btn_mon_connect = tk.Button(
            ctrl_bar,
            text="🔌 Connect",
            bg="#238636",
            fg="#fff",
            font=("Segoe UI", 9, "bold"),
            relief="flat",
            padx=10,
            command=self._toggle_monitor,
        )
        self.btn_mon_connect.pack(side="left", padx=6)

        btn_mon_rts = tk.Button(
            ctrl_bar,
            text="🔄 Pulse RTS (Reset)",
            bg="#30363d",
            fg=self.c_fg,
            relief="flat",
            command=lambda: self.monitor.pulse_reset(0.2),
        )
        btn_mon_rts.pack(side="left", padx=4)

        btn_clear = tk.Button(
            ctrl_bar,
            text="Clear",
            bg="#30363d",
            fg=self.c_fg,
            relief="flat",
            command=lambda: self.txt_mon.delete("1.0", tk.END),
        )
        btn_clear.pack(side="right", padx=2)

        self.var_autoscroll = tk.BooleanVar(value=True)
        chk_scroll = tk.Checkbutton(
            ctrl_bar,
            text="Auto-scroll",
            variable=self.var_autoscroll,
            bg=self.c_card,
            fg=self.c_fg,
            selectcolor=self.c_card,
            activebackground=self.c_card,
        )
        chk_scroll.pack(side="right", padx=6)

        term_frame = tk.Frame(self.tab_monitor, bg=self.c_term_bg)
        term_frame.pack(fill="both", expand=True, padx=4, pady=2)

        self.txt_mon = tk.Text(
            term_frame,
            bg=self.c_term_bg,
            fg=self.c_term_fg,
            insertbackground="#5af78e",
            font=("Consolas", 10),
            wrap="char",
            bd=0,
            padx=8,
            pady=8,
        )
        mon_scroll = tk.Scrollbar(term_frame, command=self.txt_mon.yview)
        self.txt_mon.configure(yscrollcommand=mon_scroll.set)
        mon_scroll.pack(side="right", fill="y")
        self.txt_mon.pack(side="left", fill="both", expand=True)

        in_bar = tk.Frame(self.tab_monitor, bg=self.c_card, padx=10, pady=8)
        in_bar.pack(fill="x", padx=4, pady=4)

        tk.Label(in_bar, text="Send Command:", bg=self.c_card, fg=self.c_fg).pack(side="left")
        self.var_mon_input = tk.StringVar()
        self.ent_mon_input = tk.Entry(
            in_bar,
            textvariable=self.var_mon_input,
            bg="#0d1117",
            fg="#ffffff",
            insertbackground="#fff",
            font=("Consolas", 10),
            bd=1,
        )
        self.ent_mon_input.pack(side="left", fill="x", expand=True, padx=6)
        self.ent_mon_input.bind("<Return>", lambda e: self._send_monitor_input())

        btn_send = tk.Button(
            in_bar,
            text="Send",
            bg=self.c_accent,
            fg="#ffffff",
            font=("Segoe UI", 9, "bold"),
            relief="flat",
            padx=12,
            command=self._send_monitor_input,
        )
        btn_send.pack(side="left", padx=2)

        # Quick shortcuts bar
        quick_frame = tk.Frame(self.tab_monitor, bg=self.c_bg, padx=4, pady=4)
        quick_frame.pack(fill="x", padx=4)
        tk.Label(quick_frame, text="Quick Commands:", font=("Segoe UI", 8), bg=self.c_bg, fg=self.c_fg_dim).pack(side="left")

        for cmd_label, cmd_text in [("STATUS", "STATUS"), ("REBOOT", "REBOOT"), ("HELP", "HELP"), ("PING", "PING")]:
            b = tk.Button(
                quick_frame,
                text=cmd_label,
                bg="#21262d",
                fg=self.c_cyan,
                font=("Segoe UI", 8),
                relief="flat",
                command=lambda c=cmd_text: self._send_quick_command(c),
            )
            b.pack(side="left", padx=4)

    # ------------------ EVENT HANDLERS & LOGIC ------------------

    def refresh_ports(self):
        ports = list_com_ports()
        device_names = [p.device for p in ports]
        display_names = [p.display_name() for p in ports]

        self.combo_port["values"] = display_names
        self.combo_mon_port["values"] = device_names

        if ports:
            chosen_disp = display_names[0]
            chosen_dev = device_names[0]
            if not self.var_port.get() or self.var_port.get() not in display_names:
                self.var_port.set(chosen_disp)
            if not self.var_mon_port.get() or self.var_mon_port.get() not in device_names:
                self.var_mon_port.set(chosen_dev)
        else:
            self.var_port.set("No COM Ports Detected")
            self.var_mon_port.set("")

    def _get_selected_port_name(self) -> str:
        val = self.var_port.get()
        if not val or "No COM" in val:
            return ""
        m = re.match(r"(COM\d+)", val, re.IGNORECASE)
        if m:
            return m.group(1).upper()
        return val.split(" ")[0].strip()

    def _populate_packages_combo(self):
        titles = [p.title for p in self.packages]
        self.combo_packages["values"] = titles
        if titles:
            self.var_pkg_title.set(titles[0])
            self._apply_package(self.packages[0])

    def _on_package_selected(self, event=None):
        title = self.var_pkg_title.get()
        for p in self.packages:
            if p.title == title:
                self._apply_package(p)
                break

    def _apply_package(self, pkg: FirmwarePackage):
        self.current_pkg = pkg
        self.lbl_pkg_desc.config(text=f"Target: {pkg.hardware_tag} — {pkg.description}")
        self.var_fw_path.set(pkg.fw_path or "")
        self.var_fw_offset.set(pkg.fw_offset or "0x00000")
        self.var_fs_path.set(pkg.fs_path or "")
        self.var_fs_offset.set(pkg.fs_offset or "0x200000")
        self.var_enable_fs.set(pkg.has_filesystem)
        self.var_baud.set(str(pkg.default_baud))
        self.var_mode.set(pkg.flash_mode)

        self._update_file_metadata()
        self._toggle_fs_enable()

    def _update_file_metadata(self):
        fw_p = self.var_fw_path.get().strip()
        if fw_p and Path(fw_p).is_file():
            sz = Path(fw_p).stat().st_size
            sz_str = f"{sz / 1024:.1f} KB ({sz:,} bytes)"
            self.lbl_fw_meta.config(text=f"Size: {sz_str} | Status: Ready", fg="#98c379")
        else:
            self.lbl_fw_meta.config(text="Firmware file not selected or missing", fg="#e06c75")

        fs_p = self.var_fs_path.get().strip()
        if fs_p and Path(fs_p).is_file():
            sz = Path(fs_p).stat().st_size
            sz_str = f"{sz / (1024*1024):.2f} MB ({sz:,} bytes)"
            self.lbl_fs_meta.config(text=f"Size: {sz_str} | Status: Ready (/data WebUI)", fg="#98c379")
        else:
            self.lbl_fs_meta.config(text="Filesystem file not selected (or not used on 1MB targets)", fg=self.c_fg_dim)

    def _toggle_fs_enable(self):
        state = "normal" if self.var_enable_fs.get() else "disabled"
        self.ent_fs.config(state=state)
        self.btn_browse_fs.config(state=state)
        self.ent_fs_offset.config(state=state)

    def _on_action_mode_changed(self):
        mode = self.var_flash_action.get()
        if mode == "clean":
            self.btn_flash.config(text="⚡ START CLEAN FLASH", bg="#238636")
        elif mode == "standard":
            self.btn_flash.config(text="⚡ FLASH FIRMWARE + LITTLEFS", bg="#1f6feb")
        elif mode == "fw_only":
            self.btn_flash.config(text="🚀 FLASH FIRMWARE ONLY", bg="#1f6feb")
        elif mode == "fs_only":
            self.btn_flash.config(text="📁 FLASH LITTLEFS ONLY", bg="#8957e5")
        elif mode == "erase_only":
            self.btn_flash.config(text="🧹 ERASE ENTIRE FLASH", bg="#da3633")

    def _browse_fw(self):
        f = filedialog.askopenfilename(
            title="Select Firmware Binary (.bin)",
            filetypes=[("Binary Files", "*.bin"), ("All Files", "*.*")],
        )
        if f:
            self.var_fw_path.set(f)
            self._update_file_metadata()

    def _browse_fs(self):
        f = filedialog.askopenfilename(
            title="Select Filesystem Binary (.bin)",
            filetypes=[("Binary Files", "*.bin"), ("All Files", "*.*")],
        )
        if f:
            self.var_fs_path.set(f)
            self._update_file_metadata()

    def _copy_log(self):
        text = self.txt_log.get("1.0", tk.END)
        self.clipboard_clear()
        self.clipboard_append(text)
        messagebox.showinfo("Copied", "Console output copied to clipboard.")

    def _on_detect_chip(self):
        port = self._get_selected_port_name()
        if not port:
            messagebox.showwarning("Port Missing", "Please select a COM port first.")
            return

        self.badge_chip.config(text=f"Probing {port}...", fg=self.c_cyan)
        self.btn_detect.config(state="disabled")

        def task():
            if self.monitor.is_connected and self.monitor.port.upper() == port.upper():
                self.monitor.disconnect()
            info = detect_chip(port, 115200)
            self.ui_queue.put(("detect_result", info))

        threading.Thread(target=task, daemon=True).start()

    def _on_reset_click(self):
        port = self._get_selected_port_name()
        if not port:
            messagebox.showwarning("Port Missing", "Please select a valid COM port.")
            return
        if self.monitor.is_connected:
            self.monitor.pulse_reset(0.25)
            self._append_log(f"\n[RESET] Pulsed RTS pin on {port}.\n", "info")
        else:
            ok = reset_device(port)
            if ok:
                self._append_log(f"\n[RESET] Hard reset triggered on {port} via RTS.\n", "success")
            else:
                self._append_log(f"\n[RESET] Failed to reset {port}.\n", "error")

    def _on_execute_click(self):
        port = self._get_selected_port_name()
        if not port:
            messagebox.showwarning("Port Missing", "Please select a valid COM port.")
            return

        mode = self.var_flash_action.get()

        try:
            baud = int(self.var_baud.get())
        except ValueError:
            baud = 921600

        flash_mode = self.var_mode.get()

        # Handle Erase Only
        if mode == "erase_only":
            if not messagebox.askyesno(
                "Confirm Flash Wipe",
                f"Are you sure you want to completely erase the flash memory on {port}?\n"
                "All firmware, filesystem, Wi-Fi keys, and tokens will be permanently erased.",
                icon="warning",
            ):
                return

            self._set_flashing_state(True)
            self._append_log(f"\n================ FULL CHIP ERASE ================\nPort: {port} | Baud: {baud}\n", "error")

            def task():
                if self.monitor.is_connected:
                    self.monitor.disconnect()
                ok = self.runner.erase_chip(
                    port=port,
                    baud=baud,
                    log_cb=lambda s: self.ui_queue.put(("log", s)),
                    progress_cb=lambda p, s: self.ui_queue.put(("progress", (p, s))),
                )
                self.ui_queue.put(("erase_done", ok))

            threading.Thread(target=task, daemon=True).start()
            return

        # Prepare files to flash
        pairs = []
        fw_path = self.var_fw_path.get().strip()
        fw_offset = self.var_fw_offset.get().strip()
        fs_path = self.var_fs_path.get().strip()
        fs_offset = self.var_fs_offset.get().strip()

        if mode in ("clean", "standard", "fw_only"):
            if not fw_path or not Path(fw_path).is_file():
                messagebox.showerror("Missing Firmware", f"Valid firmware .bin file is required:\n{fw_path}")
                return
            pairs.append((fw_offset, fw_path))

        if mode in ("clean", "standard", "fs_only") and self.var_enable_fs.get():
            if not fs_path or not Path(fs_path).is_file():
                messagebox.showerror("Missing Filesystem", f"Valid LittleFS .bin file is required:\n{fs_path}")
                return
            pairs.append((fs_offset, fs_path))

        if not pairs:
            messagebox.showwarning("No Files", "No binary files selected for flashing.")
            return

        erase_all = (mode == "clean")

        self._set_flashing_state(True)
        self._append_log(
            f"\n================ START FLASH PROCESS ================\n"
            f"Action: {mode.upper()} (Clean Wipe: {erase_all})\n"
            f"Port: {port} | Baud: {baud} | Flash Mode: {flash_mode}\n"
            f"Files to write:\n",
            "info",
        )
        for off, f in pairs:
            self._append_log(f"  - [{off}] {f}\n")

        def task():
            if self.monitor.is_connected:
                self.monitor.disconnect()

            ok = self.runner.flash(
                port=port,
                baud=baud,
                flash_mode=flash_mode,
                flash_freq="40m",
                file_offset_pairs=pairs,
                erase_all=erase_all,
                log_cb=lambda s: self.ui_queue.put(("log", s)),
                progress_cb=lambda p, s: self.ui_queue.put(("progress", (p, s))),
            )
            self.ui_queue.put(("flash_done", (ok, port)))

        threading.Thread(target=task, daemon=True).start()

    def _on_abort_click(self):
        self.runner.abort()
        self._append_log("\n[ABORT] User triggered abort!\n", "error")

    def _set_flashing_state(self, busy: bool):
        self.btn_flash.config(state="disabled" if busy else "normal")
        self.btn_detect.config(state="disabled" if busy else "normal")
        self.btn_reset.config(state="disabled" if busy else "normal")
        self.btn_abort.config(state="normal" if busy else "disabled")

    # ------------------ SERIAL MONITOR LOGIC ------------------

    def _toggle_monitor(self):
        if self.monitor.is_connected:
            self.monitor.disconnect()
        else:
            port = self.var_mon_port.get().strip()
            if not port:
                messagebox.showwarning("Port Missing", "Select a COM port for the Serial Monitor.")
                return
            try:
                baud = int(self.var_mon_baud.get())
            except ValueError:
                baud = 115200
            self.monitor.connect(port, baud)

    def _on_serial_data(self, text: str):
        self.ui_queue.put(("mon_data", text))

    def _on_serial_status(self, connected: bool, message: str):
        self.ui_queue.put(("mon_status", (connected, message)))

    def _send_monitor_input(self):
        text = self.var_mon_input.get()
        if not text:
            return
        self.var_mon_input.set("")
        self._send_raw_text(text)

    def _send_quick_command(self, text: str):
        self._send_raw_text(text)

    def _send_raw_text(self, text: str):
        if not self.monitor.is_connected:
            messagebox.showwarning("Disconnected", "Serial Monitor is not connected.")
            return
        ok = self.monitor.write(text, "\r\n")
        if ok:
            self.txt_mon.insert(tk.END, f">> {text}\n")
            if self.var_autoscroll.get():
                self.txt_mon.see(tk.END)

    # ------------------ UI QUEUE DISPATCHER ------------------

    def _process_ui_queue(self):
        try:
            while True:
                msg_type, payload = self.ui_queue.get_nowait()

                if msg_type == "log":
                    self._append_log(payload)

                elif msg_type == "progress":
                    pct, status_text = payload
                    self.prog_bar["value"] = pct
                    self.lbl_status.config(text=f"Status: {status_text}")

                elif msg_type == "detect_result":
                    self.btn_detect.config(state="normal")
                    info: ChipInfo = payload
                    if info.success:
                        self.badge_chip.config(
                            text=(
                                f"✅ Chip: {info.chip_type} | Flash: {info.flash_size}\n"
                                f"MAC: {info.mac} | Crystal: {info.crystal} | Features: {info.features}"
                            ),
                            fg="#98c379",
                        )
                        self._append_log(f"\n[CHIP DETECTED]\n{info.raw_output}\n", "success")
                    else:
                        self.badge_chip.config(text=f"❌ Detection failed:\n{info.error}", fg="#e06c75")
                        self._append_log(f"\n[DETECT ERROR]\n{info.error}\n", "error")

                elif msg_type == "erase_done":
                    self._set_flashing_state(False)
                    if payload:
                        self.lbl_status.config(text="Status: Flash Erase Completed Successfully!")
                        messagebox.showinfo("Success", "Flash memory erased successfully.")
                    else:
                        self.lbl_status.config(text="Status: Flash Erase Failed.")
                        messagebox.showerror("Error", "Flash erase failed. Check console log for details.")

                elif msg_type == "flash_done":
                    ok, port = payload
                    self._set_flashing_state(False)
                    if ok:
                        self.lbl_status.config(text="Status: Flashing Completed Successfully! 100%")
                        if self.var_auto_mon.get():
                            self.notebook.select(self.tab_monitor)
                            self.var_mon_port.set(port)
                            self.var_mon_baud.set("115200")
                            self.after(500, self._toggle_monitor)
                    else:
                        self.lbl_status.config(text="Status: Flashing Failed.")

                elif msg_type == "mon_data":
                    self.txt_mon.insert(tk.END, payload)
                    if self.var_autoscroll.get():
                        self.txt_mon.see(tk.END)

                elif msg_type == "mon_status":
                    connected, msg = payload
                    if connected:
                        self.btn_mon_connect.config(text="🔌 Disconnect", bg="#da3633")
                        self.txt_mon.insert(tk.END, f"\n--- {msg} ---\n")
                    else:
                        self.btn_mon_connect.config(text="🔌 Connect", bg="#238636")
                        self.txt_mon.insert(tk.END, f"\n--- {msg} ---\n")
                    if self.var_autoscroll.get():
                        self.txt_mon.see(tk.END)

        except queue.Empty:
            pass
        finally:
            self.after(50, self._process_ui_queue)

    def _append_log(self, text: str, tag: Optional[str] = None):
        self.txt_log.insert(tk.END, text, tag if tag else "")
        self.txt_log.see(tk.END)

    def _on_close(self):
        if self.runner.is_running:
            if not messagebox.askyesno("Exit Confirmation", "Flashing operation is in progress. Abort and exit?"):
                return
            self.runner.abort()
        if self.monitor.is_connected:
            self.monitor.disconnect()
        self.destroy()


def run_gui():
    app = ModernFlasherApp()
    app.mainloop()


if __name__ == "__main__":
    run_gui()
