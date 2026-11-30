"""
SmartHome Node Flasher - Backend Engine
Handles COM port enumeration, device chip detection, firmware discovery,
and esptool execution with real-time streaming output and progress reporting.
"""

import os
import re
import sys
import time
import subprocess
import threading
from pathlib import Path
from dataclasses import dataclass, field
from typing import List, Dict, Optional, Callable, Tuple

try:
    import serial
    import serial.tools.list_ports
except ImportError:
    serial = None


@dataclass
class PortInfo:
    device: str
    description: str
    hwid: str
    is_usb: bool = False

    def display_name(self) -> str:
        if self.description and self.description != "n/a" and self.device not in self.description:
            return f"{self.device} - {self.description}"
        return self.device


@dataclass
class ChipInfo:
    success: bool
    chip_type: str = "Unknown"
    mac: str = "Unknown"
    crystal: str = "Unknown"
    features: str = "Unknown"
    flash_size: str = "Unknown"
    manufacturer_id: str = "Unknown"
    device_id: str = "Unknown"
    raw_output: str = ""
    error: str = ""


@dataclass
class BoardProfile:
    id: str
    name: str
    chip_family: str  # esp8266 or esp32
    default_baud: int
    flash_mode: str  # dio, dout, qio, keep
    flash_freq: str  # 40m, 80m, keep
    default_fw_offset: str
    default_fs_offset: str
    has_filesystem: bool
    description: str
    recommended_bin_pattern: str
    recommended_fs_pattern: str


@dataclass
class FirmwarePackage:
    id: str
    title: str
    hardware_tag: str
    description: str
    fw_path: Optional[str] = None
    fw_offset: str = "0x00000"
    fw_size_str: str = ""
    fs_path: Optional[str] = None
    fs_offset: str = "0x200000"
    fs_size_str: str = ""
    has_filesystem: bool = True
    flash_mode: str = "dio"
    flash_freq: str = "40m"
    default_baud: int = 921600
    clean_erase_recommended: bool = True



BOARD_PROFILES: Dict[str, BoardProfile] = {
    "esp8266_4m": BoardProfile(
        id="esp8266_4m",
        name="NodeMCU / ESP8266 4MB (Standard)",
        chip_family="esp8266",
        default_baud=921600,
        flash_mode="dio",
        flash_freq="40m",
        default_fw_offset="0x00000",
        default_fs_offset="0x200000",
        has_filesystem=True,
        description="ESP8266 4MB flash (NodeMCU, Wemos D1 Mini). Firmware at 0x0, LittleFS at 0x200000.",
        recommended_bin_pattern=r"firmware-esp8266_4m.*\.bin$|firmware\.bin$",
        recommended_fs_pattern=r"littlefs-esp8266_4m.*\.bin$|littlefs\.bin$",
    ),
    "nodemcu_pcf8574": BoardProfile(
        id="nodemcu_pcf8574",
        name="NodeMCU + PCF8574 (I2C Expander)",
        chip_family="esp8266",
        default_baud=921600,
        flash_mode="dio",
        flash_freq="40m",
        default_fw_offset="0x00000",
        default_fs_offset="0x200000",
        has_filesystem=True,
        description="NodeMCU with 8-channel PCF8574 I2C relay driver. LittleFS at 0x200000.",
        recommended_bin_pattern=r"firmware-nodemcu_pcf8574.*\.bin$",
        recommended_fs_pattern=r"littlefs.*\.bin$",
    ),
    "esp01_1m": BoardProfile(
        id="esp01_1m",
        name="ESP-01 / ESP-01S (1MB Flash)",
        chip_family="esp8266",
        default_baud=115200,
        flash_mode="dout",
        flash_freq="40m",
        default_fw_offset="0x00000",
        default_fs_offset="",
        has_filesystem=False,
        description="ESP-01 1MB flash module. Requires DOUT mode. Embedded PROGMEM WebUI.",
        recommended_bin_pattern=r"firmware-esp01_1m.*\.bin$",
        recommended_fs_pattern="",
    ),
    "esp01_pcf8574": BoardProfile(
        id="esp01_pcf8574",
        name="ESP-01 + PCF8574 (1MB Flash)",
        chip_family="esp8266",
        default_baud=115200,
        flash_mode="dout",
        flash_freq="40m",
        default_fw_offset="0x00000",
        default_fs_offset="",
        has_filesystem=False,
        description="ESP-01 with PCF8574 expander. DOUT flash mode.",
        recommended_bin_pattern=r"firmware-esp01_pcf8574.*\.bin$",
        recommended_fs_pattern="",
    ),
    "esp32dev": BoardProfile(
        id="esp32dev",
        name="ESP32 DevKit (ESP-WROOM-32)",
        chip_family="esp32",
        default_baud=921600,
        flash_mode="dio",
        flash_freq="40m",
        default_fw_offset="0x10000",
        default_fs_offset="0x290000",
        has_filesystem=True,
        description="ESP32 dual-core module. Firmware app at 0x10000 (or 0x0 if merged).",
        recommended_bin_pattern=r"esp32.*\.bin$",
        recommended_fs_pattern=r"littlefs-esp32.*\.bin$",
    ),
    "custom": BoardProfile(
        id="custom",
        name="Custom / Manual Configuration",
        chip_family="auto",
        default_baud=460800,
        flash_mode="keep",
        flash_freq="keep",
        default_fw_offset="0x00000",
        default_fs_offset="0x200000",
        has_filesystem=True,
        description="Specify arbitrary binary files, offsets, and flashing parameters.",
        recommended_bin_pattern=r".*\.bin$",
        recommended_fs_pattern=r".*\.bin$",
    ),
}


def list_com_ports() -> List[PortInfo]:
    """Scan and return all available COM ports."""
    ports: List[PortInfo] = []
    if serial is None or not hasattr(serial.tools, "list_ports"):
        return ports

    try:
        for p in serial.tools.list_ports.comports():
            hwid = (p.hwid or "").upper()
            is_usb = any(k in hwid for k in ["USB", "VID:PID", "FTDI", "CH340", "CP210", "PROLIFIC"])
            ports.append(
                PortInfo(
                    device=p.device,
                    description=p.description or "",
                    hwid=p.hwid or "",
                    is_usb=is_usb,
                )
            )
    except Exception as e:
        print(f"Error enumerating serial ports: {e}", file=sys.stderr)

    # Sort so USB ports are first, then alphabetical by COM device name
    ports.sort(key=lambda x: (not x.is_usb, int(re.sub(r"\D", "", x.device) or 999)))
    return ports


def find_workspace_binaries(base_dir: Optional[Path] = None) -> Dict[str, List[Path]]:
    """
    Search the workspace for firmware and filesystem binary files.
    Groups results into 'firmware' and 'filesystem'.
    """
    if base_dir is None:
        # Traverse up from current file to find project root
        current = Path(__file__).resolve().parent
        for _ in range(3):
            if (current / "node-firmware").exists() or (current / "prod").exists():
                base_dir = current
                break
            current = current.parent
        if base_dir is None:
            base_dir = Path.cwd()

    found = {"firmware": [], "filesystem": []}
    search_dirs = [
        base_dir / "node-firmware" / "releases",
        base_dir / "prod" / "node",
        base_dir / "node-firmware" / ".pio" / "build",
        base_dir / "node-firmware",
    ]

    seen = set()
    for sdir in search_dirs:
        if not sdir.exists():
            continue
        for f in sdir.rglob("*.bin"):
            f_res = f.resolve()
            if f_res in seen:
                continue
            seen.add(f_res)
            name_lower = f.name.lower()
            if "littlefs" in name_lower or "spiffs" in name_lower:
                found["filesystem"].append(f_res)
            else:
                found["firmware"].append(f_res)

    # Sort by modification time (newest first)
    found["firmware"].sort(key=lambda p: p.stat().st_mtime, reverse=True)
    found["filesystem"].sort(key=lambda p: p.stat().st_mtime, reverse=True)
    return found


def _format_size(size_bytes: int) -> str:
    if size_bytes >= 1024 * 1024:
        return f"{size_bytes / (1024 * 1024):.2f} MB"
    return f"{size_bytes / 1024:.1f} KB"


def get_available_packages(base_dir: Optional[Path] = None) -> List[FirmwarePackage]:
    """
    Generate unified list of ready-to-flash firmware + filesystem packages.
    """
    bins = find_workspace_binaries(base_dir)
    packages: List[FirmwarePackage] = []

    def find_file(category: str, pattern: str) -> Optional[Path]:
        regex = re.compile(pattern, re.IGNORECASE)
        for p in bins.get(category, []):
            if regex.search(p.name) or regex.search(str(p)):
                return p
        return None

    # 1. Release v1.7.0 ESP8266 4MB Standard
    fw_esp4m = find_file("firmware", r"firmware-esp8266_4m.*v1\.7\.0.*\.bin")
    fs_esp4m = find_file("filesystem", r"littlefs-esp8266_4m.*v1\.7\.0.*\.bin|littlefs.*v1\.7\.0")
    if fw_esp4m:
        packages.append(
            FirmwarePackage(
                id="rel_esp8266_4m_v170",
                title="[Release v1.7.0] ESP8266 4MB Standard (NodeMCU / D1 Mini)",
                hardware_tag="ESP8266 4MB",
                description="Official release v1.7.0 for ESP8266 4MB. Includes REST API, WebUI, and full sensor engine.",
                fw_path=str(fw_esp4m),
                fw_offset="0x00000",
                fw_size_str=_format_size(fw_esp4m.stat().st_size),
                fs_path=str(fs_esp4m) if fs_esp4m else None,
                fs_offset="0x200000",
                fs_size_str=_format_size(fs_esp4m.stat().st_size) if fs_esp4m else "",
                has_filesystem=bool(fs_esp4m),
                flash_mode="dio",
                flash_freq="40m",
                default_baud=921600,
            )
        )

    # 2. Release v1.7.0 NodeMCU + PCF8574
    fw_pcf = find_file("firmware", r"firmware-nodemcu_pcf8574.*v1\.7\.0.*\.bin")
    fs_pcf = find_file("filesystem", r"littlefs.*nodemcu_pcf8574.*v1\.7\.0|littlefs-esp8266_4m.*v1\.7\.0")
    if fw_pcf:
        packages.append(
            FirmwarePackage(
                id="rel_nodemcu_pcf_v170",
                title="[Release v1.7.0] NodeMCU + PCF8574 (8-Relay I2C Expander)",
                hardware_tag="ESP8266 4MB + PCF8574",
                description="Official release v1.7.0 with PCF8574 8-channel relay expander support enabled.",
                fw_path=str(fw_pcf),
                fw_offset="0x00000",
                fw_size_str=_format_size(fw_pcf.stat().st_size),
                fs_path=str(fs_pcf) if fs_pcf else None,
                fs_offset="0x200000",
                fs_size_str=_format_size(fs_pcf.stat().st_size) if fs_pcf else "",
                has_filesystem=bool(fs_pcf),
                flash_mode="dio",
                flash_freq="40m",
                default_baud=921600,
            )
        )

    # 3. Local build: esp8266_4m
    fw_build_4m = find_file("firmware", r"\.pio[\\/]build[\\/]esp8266_4m[\\/]firmware\.bin")
    fs_build_4m = find_file("filesystem", r"\.pio[\\/]build[\\/]esp8266_4m[\\/]littlefs\.bin")
    if fw_build_4m:
        packages.append(
            FirmwarePackage(
                id="build_esp8266_4m",
                title="[Local Build] ESP8266 4MB (.pio/build/esp8266_4m)",
                hardware_tag="ESP8266 4MB (Dev)",
                description="Latest build output compiled from source code via PlatformIO.",
                fw_path=str(fw_build_4m),
                fw_offset="0x00000",
                fw_size_str=_format_size(fw_build_4m.stat().st_size),
                fs_path=str(fs_build_4m) if fs_build_4m else None,
                fs_offset="0x200000",
                fs_size_str=_format_size(fs_build_4m.stat().st_size) if fs_build_4m else "",
                has_filesystem=bool(fs_build_4m),
                flash_mode="dio",
                flash_freq="40m",
                default_baud=921600,
            )
        )

    # 4. Local build: nodemcu_pcf8574
    fw_build_pcf = find_file("firmware", r"\.pio[\\/]build[\\/]nodemcu_pcf8574[\\/]firmware\.bin")
    if fw_build_pcf:
        packages.append(
            FirmwarePackage(
                id="build_nodemcu_pcf8574",
                title="[Local Build] NodeMCU + PCF8574 (.pio/build/nodemcu_pcf8574)",
                hardware_tag="NodeMCU PCF8574 (Dev)",
                description="Latest PCF8574 build output compiled from source code via PlatformIO.",
                fw_path=str(fw_build_pcf),
                fw_offset="0x00000",
                fw_size_str=_format_size(fw_build_pcf.stat().st_size),
                fs_path=str(fs_build_4m) if fs_build_4m else None,
                fs_offset="0x200000",
                fs_size_str=_format_size(fs_build_4m.stat().st_size) if fs_build_4m else "",
                has_filesystem=bool(fs_build_4m),
                flash_mode="dio",
                flash_freq="40m",
                default_baud=921600,
            )
        )

    # 5. ESP-01 / ESP-01S (1MB)
    packages.append(
        FirmwarePackage(
            id="esp01_1m_preset",
            title="[Target Preset] ESP-01 / ESP-01S (1MB Flash - DOUT Mode)",
            hardware_tag="ESP8266 1MB",
            description="ESP-01 1MB module. Requires DOUT flash mode at 115200 baud. PROGMEM HTML (no LittleFS).",
            fw_path="",
            fw_offset="0x00000",
            fs_path=None,
            fs_offset="",
            has_filesystem=False,
            flash_mode="dout",
            flash_freq="40m",
            default_baud=115200,
        )
    )

    # 6. ESP32 DevKit
    packages.append(
        FirmwarePackage(
            id="esp32_preset",
            title="[Target Preset] ESP32 DevKit (ESP-WROOM-32)",
            hardware_tag="ESP32 4MB+",
            description="ESP32 dual-core module. Firmware at 0x10000 (app partition) or 0x0 (merged binary).",
            fw_path="",
            fw_offset="0x10000",
            fs_path="",
            fs_offset="0x290000",
            has_filesystem=True,
            flash_mode="dio",
            flash_freq="40m",
            default_baud=921600,
        )
    )

    # 7. Custom / Manual
    packages.append(
        FirmwarePackage(
            id="custom_pkg",
            title="[Custom / Manual] Choose Files & Offsets Manually...",
            hardware_tag="Custom",
            description="Browse for custom .bin files and configure custom hex offsets.",
            fw_path="",
            fw_offset="0x00000",
            fs_path="",
            fs_offset="0x200000",
            has_filesystem=True,
            flash_mode="dio",
            flash_freq="40m",
            default_baud=921600,
        )
    )

    return packages


def get_python_exe() -> str:
    """Return python executable path for subprocess calls."""
    return sys.executable


def detect_chip(port: str, baud: int = 115200) -> ChipInfo:
    """
    Query chip details using esptool flash-id.
    """
    cmd = [
        get_python_exe(),
        "-m",
        "esptool",
        "--port",
        port,
        "--baud",
        str(baud),
        "--connect-attempts",
        "3",
        "flash-id",
    ]

    try:
        proc = subprocess.run(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            timeout=15,
        )
        output = proc.stdout

        if proc.returncode != 0:
            return ChipInfo(
                success=False,
                error=f"Connection failed (code {proc.returncode}).\n{output}",
                raw_output=output,
            )

        info = ChipInfo(success=True, raw_output=output)

        # Parse Chip type
        m = re.search(r"Chip type:\s+(.+)", output)
        if m:
            info.chip_type = m.group(1).strip()
        else:
            m = re.search(r"Detecting chip type\.\.\.\s+(.+)", output)
            if m:
                info.chip_type = m.group(1).strip()

        # Parse MAC
        m = re.search(r"MAC:\s+([0-9a-fA-F:]{17})", output)
        if m:
            info.mac = m.group(1).strip()

        # Parse Crystal
        m = re.search(r"Crystal frequency:\s+(.+)", output)
        if m:
            info.crystal = m.group(1).strip()

        # Parse Features
        m = re.search(r"Features:\s+(.+)", output)
        if m:
            info.features = m.group(1).strip()

        # Parse Flash Size
        m = re.search(r"Detected flash size:\s+(.+)", output)
        if m:
            info.flash_size = m.group(1).strip()

        # Parse Manufacturer / Device
        m = re.search(r"Manufacturer:\s+([0-9a-fA-F]+)", output)
        if m:
            info.manufacturer_id = m.group(1).strip()
        m = re.search(r"Device:\s+([0-9a-fA-F]+)", output)
        if m:
            info.device_id = m.group(1).strip()

        return info

    except subprocess.TimeoutExpired:
        return ChipInfo(
            success=False,
            error="Connection timed out while probing chip. Ensure the node is connected and not locked by another process.",
        )
    except Exception as e:
        return ChipInfo(success=False, error=f"Detection error: {e}")


def reset_device(port: str, delay_sec: float = 0.25) -> bool:
    """
    Perform hardware reset on NodeMCU / ESP board using RTS / DTR pins via pyserial.
    NodeMCU reset sequence: DTR low, RTS high -> RTS low.
    """
    if serial is None:
        return False
    try:
        ser = serial.Serial(port)
        ser.setDTR(False)
        ser.setRTS(True)
        time.sleep(delay_sec)
        ser.setRTS(False)
        ser.setDTR(False)
        time.sleep(0.1)
        ser.close()
        return True
    except Exception as e:
        print(f"Error resetting device on {port}: {e}", file=sys.stderr)
        return False


class FlasherRunner:
    """
    Manages an active flashing or erasing subprocess, streaming stdout
    and extracting live progress percentages.
    """

    def __init__(self):
        self._proc: Optional[subprocess.Popen] = None
        self._lock = threading.Lock()
        self.is_running = False

    def abort(self):
        """Terminate the active esptool process."""
        with self._lock:
            if self._proc and self.is_running:
                try:
                    self._proc.terminate()
                    time.sleep(0.5)
                    if self._proc.poll() is None:
                        self._proc.kill()
                except Exception as e:
                    print(f"Error aborting esptool: {e}", file=sys.stderr)
                self.is_running = False

    def erase_chip(
        self,
        port: str,
        baud: int = 460800,
        log_cb: Optional[Callable[[str], None]] = None,
        progress_cb: Optional[Callable[[float, str], None]] = None,
    ) -> bool:
        """Erase entire SPI flash."""
        cmd = [
            get_python_exe(),
            "-m",
            "esptool",
            "--port",
            port,
            "--baud",
            str(baud),
            "--connect-attempts",
            "3",
            "erase-flash",
        ]
        return self._run_command(cmd, "Erasing Flash", log_cb, progress_cb)

    def flash(
        self,
        port: str,
        baud: int,
        flash_mode: str,
        flash_freq: str,
        file_offset_pairs: List[Tuple[str, str]],  # [(offset_hex, file_path), ...]
        erase_all: bool = False,
        log_cb: Optional[Callable[[str], None]] = None,
        progress_cb: Optional[Callable[[float, str], None]] = None,
    ) -> bool:
        """
        Flash one or more binary files to specified hex offsets.
        """
        if not file_offset_pairs:
            if log_cb:
                log_cb("Error: No binary files specified for flashing.\n")
            return False

        # Validate that files exist
        for offset, fpath in file_offset_pairs:
            p = Path(fpath)
            if not p.is_file():
                if log_cb:
                    log_cb(f"Error: Binary file does not exist: {fpath}\n")
                return False

        cmd = [
            get_python_exe(),
            "-m",
            "esptool",
            "--port",
            port,
            "--baud",
            str(baud),
            "--connect-attempts",
            "3",
            "write-flash",
            "--flash-size",
            "detect",
        ]

        if flash_mode and flash_mode != "keep":
            cmd.extend(["--flash-mode", flash_mode])
        if flash_freq and flash_freq != "keep":
            cmd.extend(["--flash-freq", flash_freq])
        if erase_all:
            cmd.append("--erase-all")

        # Append address & file arguments
        for offset, fpath in file_offset_pairs:
            cmd.append(offset.strip())
            cmd.append(str(Path(fpath).resolve()))

        return self._run_command(cmd, "Flashing Node", log_cb, progress_cb)

    def _run_command(
        self,
        cmd: List[str],
        action_name: str,
        log_cb: Optional[Callable[[str], None]] = None,
        progress_cb: Optional[Callable[[float, str], None]] = None,
    ) -> bool:
        with self._lock:
            self.is_running = True

        if log_cb:
            log_cb(f">>> Running: {' '.join(cmd)}\n\n")
        if progress_cb:
            progress_cb(0.0, f"{action_name}: Connecting...")

        try:
            # Creationflags to prevent popup console windows on Windows
            creationflags = 0
            if sys.platform == "win32":
                creationflags = subprocess.CREATE_NO_WINDOW

            self._proc = subprocess.Popen(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1,
                universal_newlines=True,
                creationflags=creationflags,
            )

            current_progress = 0.0

            # Regex for progress parsing:
            # e.g., "Writing at 0x00040000... (32 %)" or "Erasing flash..."
            prog_re = re.compile(r"\((\d+)\s*%\)")

            for line in self._proc.stdout:
                if log_cb:
                    log_cb(line)

                # Parse status messages
                if "Connecting" in line:
                    if progress_cb:
                        progress_cb(5.0, "Connecting to ESP...")
                elif "Uploading stub flasher" in line or "Running stub flasher" in line:
                    if progress_cb:
                        progress_cb(10.0, "Running stub flasher...")
                elif "Erasing flash" in line:
                    if progress_cb:
                        progress_cb(15.0, "Erasing target sectors...")
                elif "Compressed" in line or "Writing at" in line:
                    m = prog_re.search(line)
                    if m:
                        pct = float(m.group(1))
                        # Scale 20% to 95%
                        scaled = 20.0 + (pct * 0.75)
                        current_progress = scaled
                        if progress_cb:
                            progress_cb(scaled, f"Writing: {int(pct)}%")
                elif "Leaving... Hard resetting" in line or "Hash of data verified" in line:
                    if progress_cb:
                        progress_cb(100.0, "Flash completed & verified!")

            self._proc.wait()
            return_code = self._proc.returncode

            with self._lock:
                self.is_running = False

            if return_code == 0:
                if progress_cb:
                    progress_cb(100.0, f"{action_name} successful!")
                if log_cb:
                    log_cb(f"\n[SUCCESS] {action_name} completed successfully.\n")
                return True
            else:
                if progress_cb:
                    progress_cb(current_progress, f"Failed (exit code {return_code})")
                if log_cb:
                    log_cb(f"\n[FAILED] {action_name} failed with exit code {return_code}.\n")
                return False

        except Exception as e:
            with self._lock:
                self.is_running = False
            if progress_cb:
                progress_cb(0.0, f"Error: {e}")
            if log_cb:
                log_cb(f"\n[EXCEPTION] {e}\n")
            return False
