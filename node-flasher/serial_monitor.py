"""
SmartHome Node Flasher - Serial Monitor Module
Provides interactive, non-blocking serial communication with the connected node:
reading serial stream, writing commands, toggling RTS/DTR pins, and handling auto-reconnect.
"""

import sys
import time
import threading
from typing import Optional, Callable

try:
    import serial
except ImportError:
    serial = None


class SerialMonitor:
    def __init__(
        self,
        on_data: Optional[Callable[[str], None]] = None,
        on_status: Optional[Callable[[bool, str], None]] = None,
    ):
        """
        on_data: callback(text: str) called whenever new characters arrive
        on_status: callback(connected: bool, message: str) called when connection state changes
        """
        self.on_data = on_data
        self.on_status = on_status
        self.ser: Optional[serial.Serial] = None
        self.port: str = ""
        self.baudrate: int = 115200
        self._running = False
        self._thread: Optional[threading.Thread] = None
        self._lock = threading.Lock()

    @property
    def is_connected(self) -> bool:
        with self._lock:
            return bool(self.ser and self.ser.is_open)

    def connect(self, port: str, baudrate: int = 115200) -> bool:
        """Connect to the given COM port at the specified baud rate."""
        if serial is None:
            if self.on_status:
                self.on_status(False, "pyserial library is not installed.")
            return False

        self.disconnect()

        try:
            with self._lock:
                self.ser = serial.Serial(
                    port=port,
                    baudrate=baudrate,
                    bytesize=serial.EIGHTBITS,
                    parity=serial.PARITY_NONE,
                    stopbits=serial.STOPBITS_ONE,
                    timeout=0.2,
                    xonxoff=False,
                    rtscts=False,
                    dsrdtr=False,
                )
                self.port = port
                self.baudrate = baudrate
                self._running = True

            self._thread = threading.Thread(target=self._read_loop, daemon=True)
            self._thread.start()

            if self.on_status:
                self.on_status(True, f"Connected to {port} @ {baudrate} baud")
            return True

        except Exception as e:
            with self._lock:
                self.ser = None
                self._running = False
            msg = f"Failed to connect to {port}: {e}"
            if self.on_status:
                self.on_status(False, msg)
            return False

    def disconnect(self):
        """Safely disconnect and release the COM port."""
        self._running = False
        with self._lock:
            if self.ser:
                try:
                    if self.ser.is_open:
                        self.ser.close()
                except Exception:
                    pass
                self.ser = None

        if self._thread and self._thread.is_alive():
            if self._thread != threading.current_thread():
                self._thread.join(timeout=1.0)
            self._thread = None

        if self.on_status:
            self.on_status(False, "Disconnected")

    def _read_loop(self):
        """Background thread reading from the serial port."""
        while self._running:
            ser_inst = None
            with self._lock:
                ser_inst = self.ser

            if not ser_inst or not ser_inst.is_open:
                break

            try:
                waiting = ser_inst.in_waiting
                if waiting > 0:
                    raw = ser_inst.read(waiting)
                    if raw:
                        text = raw.decode("utf-8", errors="replace")
                        if self.on_data:
                            self.on_data(text)
                else:
                    time.sleep(0.02)
            except (serial.SerialException, OSError) as e:
                # Port might have been closed or device unplugged
                if self._running:
                    self._running = False
                    if self.on_status:
                        self.on_status(False, f"Connection lost: {e}")
                break
            except Exception as e:
                time.sleep(0.05)

    def write(self, text: str, newline: str = "\r\n") -> bool:
        """Write string to the open serial port."""
        with self._lock:
            if not self.ser or not self.ser.is_open:
                return False
            try:
                data = (text + newline).encode("utf-8", errors="replace")
                self.ser.write(data)
                self.ser.flush()
                return True
            except Exception as e:
                print(f"Error writing to serial port: {e}", file=sys.stderr)
                return False

    def toggle_rts(self, state: bool):
        """Set RTS pin state (used for chip reset on many boards)."""
        with self._lock:
            if self.ser and self.ser.is_open:
                try:
                    self.ser.setRTS(state)
                except Exception:
                    pass

    def toggle_dtr(self, state: bool):
        """Set DTR pin state (used for boot mode toggle)."""
        with self._lock:
            if self.ser and self.ser.is_open:
                try:
                    self.ser.setDTR(state)
                except Exception:
                    pass

    def pulse_reset(self, delay: float = 0.2):
        """Pulse the hardware reset line (RTS high then low)."""
        with self._lock:
            if not self.ser or not self.ser.is_open:
                return
            try:
                self.ser.setDTR(False)
                self.ser.setRTS(True)
                time.sleep(delay)
                self.ser.setRTS(False)
                self.ser.setDTR(False)
            except Exception as e:
                print(f"Error pulsing reset: {e}", file=sys.stderr)
