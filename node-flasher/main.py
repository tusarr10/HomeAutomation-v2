"""
SmartHome Unified Node Flasher - Unified Application Entry Point
Supports:
  1. Desktop GUI (Tkinter) - Default when launched or double-clicked
  2. Web Interface (Browser) - via --web flag
  3. CLI Mode (Automation / Headless) - via --cli flag
  4. Quick Utilities: --ports, --detect -p COMx, --erase -p COMx
"""

import sys
import argparse
from pathlib import Path

# Add local directory to python module path
sys.path.insert(0, str(Path(__file__).resolve().parent))

from flasher_backend import (
    list_com_ports,
    detect_chip,
    reset_device,
    FlasherRunner,
    find_workspace_binaries,
    BOARD_PROFILES,
)


def run_cli_flash(args):
    runner = FlasherRunner()
    port = args.port
    baud = args.baud or 921600
    mode = args.mode or "dio"
    freq = args.freq or "40m"
    erase_all = bool(args.erase_all)

    pairs = []
    if args.fw:
        pairs.append((args.fw_offset or "0x00000", args.fw))
    if args.fs:
        pairs.append((args.fs_offset or "0x200000", args.fs))

    if not pairs:
        print("[ERROR] No firmware binary specified. Provide --fw <path>.", file=sys.stderr)
        sys.exit(1)

    print(f"\n=======================================================")
    print(f"⚡ SmartHome Node Flasher CLI")
    print(f"Target Port: {port} | Baud: {baud} | Mode: {mode}")
    print(f"Files to flash:")
    for offset, fpath in pairs:
        print(f"  - Offset {offset}: {fpath}")
    print(f"=======================================================\n")

    def log_cb(line):
        sys.stdout.write(line)
        sys.stdout.flush()

    def prog_cb(pct, status):
        pass

    ok = runner.flash(
        port=port,
        baud=baud,
        flash_mode=mode,
        flash_freq=freq,
        file_offset_pairs=pairs,
        erase_all=erase_all,
        log_cb=log_cb,
        progress_cb=prog_cb,
    )

    if ok:
        print("\n[SUCCESS] Node firmware flash completed successfully!")
        if args.reset:
            print("Resetting board via RTS pin...")
            reset_device(port)
        sys.exit(0)
    else:
        print("\n[FAILED] Node firmware flash failed.", file=sys.stderr)
        sys.exit(1)


def main():
    parser = argparse.ArgumentParser(
        description="SmartHome Node Flasher - COM Port Programmer for ESP8266 & ESP32"
    )
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--gui", action="store_true", help="Launch Desktop Tkinter GUI (Default)")
    group.add_argument("--web", action="store_true", help="Launch Web Browser Interface on port 8088")
    group.add_argument("--cli", action="store_true", help="Run in Command-Line Flasher mode")
    group.add_argument("--ports", action="store_true", help="List all available COM ports and exit")
    group.add_argument("--detect", action="store_true", help="Probe chip on specified port and exit")
    group.add_argument("--erase", action="store_true", help="Erase entire flash on specified port and exit")
    group.add_argument("--reset", action="store_true", help="Pulse RTS line to reset chip and exit")

    parser.add_argument("-p", "--port", type=str, help="Serial COM port (e.g. COM6)")
    parser.add_argument("-b", "--baud", type=int, default=921600, help="Flash baud rate (default: 921600)")
    parser.add_argument("-m", "--mode", type=str, default="dio", choices=["dio", "dout", "qio", "keep"], help="SPI Flash mode (default: dio)")
    parser.add_argument("-f", "--freq", type=str, default="40m", choices=["40m", "80m", "keep"], help="SPI Flash freq (default: 40m)")
    parser.add_argument("--fw", type=str, help="Path to firmware .bin file")
    parser.add_argument("--fw-offset", type=str, default="0x00000", help="Firmware flash offset (default: 0x00000)")
    parser.add_argument("--fs", type=str, help="Path to LittleFS / filesystem .bin file")
    parser.add_argument("--fs-offset", type=str, default="0x200000", help="Filesystem flash offset (default: 0x200000)")
    parser.add_argument("--erase-all", action="store_true", help="Erase entire chip before writing")
    parser.add_argument("--web-host", type=str, default="127.0.0.1", help="Web UI host binding (default: 127.0.0.1)")
    parser.add_argument("--web-port", type=int, default=8088, help="Web UI port (default: 8088)")

    args = parser.parse_args()

    # Utility: List Ports
    if args.ports:
        ports = list_com_ports()
        print(f"\nDiscovered {len(ports)} COM Ports:")
        for p in ports:
            usb_marker = "[USB]" if p.is_usb else "     "
            print(f"  {usb_marker} {p.device:<7} : {p.description} ({p.hwid})")
        print()
        return

    # Utility: Reset
    if args.reset and not args.cli:
        if not args.port:
            print("[ERROR] Please specify --port COMx.", file=sys.stderr)
            sys.exit(1)
        ok = reset_device(args.port)
        print(f"Reset {args.port}: {'Success' if ok else 'Failed'}")
        return

    # Utility: Detect Chip
    if args.detect:
        if not args.port:
            print("[ERROR] Please specify --port COMx.", file=sys.stderr)
            sys.exit(1)
        print(f"Probing chip on {args.port}...")
        info = detect_chip(args.port, baud=args.baud or 115200)
        if info.success:
            print(f"\n✅ Chip Detected Successfully:")
            print(f"  - Chip Model:  {info.chip_type}")
            print(f"  - MAC Address: {info.mac}")
            print(f"  - Flash Size:  {info.flash_size}")
            print(f"  - Crystal:     {info.crystal}")
            print(f"  - Features:    {info.features}\n")
        else:
            print(f"\n❌ Detection failed: {info.error}\n", file=sys.stderr)
            sys.exit(1)
        return

    # Utility: Erase Flash
    if args.erase:
        if not args.port:
            print("[ERROR] Please specify --port COMx.", file=sys.stderr)
            sys.exit(1)
        runner = FlasherRunner()
        print(f"Erasing entire flash on {args.port}...")
        ok = runner.erase_chip(
            port=args.port,
            baud=args.baud or 460800,
            log_cb=lambda s: sys.stdout.write(s),
        )
        sys.exit(0 if ok else 1)

    # Mode: CLI Flash
    if args.cli:
        if not args.port:
            print("[ERROR] --cli requires --port COMx", file=sys.stderr)
            sys.exit(1)
        run_cli_flash(args)
        return

    # Mode: Web Interface
    if args.web:
        from flasher_web import run_web
        run_web(host=args.web_host, port=args.web_port)
        return

    # Default Mode: Desktop GUI
    from flasher_gui import run_gui
    run_gui()


if __name__ == "__main__":
    main()
