package httpapi

import (
	"crypto/md5"
	"encoding/hex"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestStreamFirmwareToNode_SendsMultipartMD5AndBasicAuth(t *testing.T) {
	payload := append([]byte{0xE9, 0x03, 0x02, 0x20}, []byte("SMARTHOME_FIRMWARE_TEST_BINARY_PAYLOAD")...)
	sum := md5.Sum(payload)
	expectedMD5 := hex.EncodeToString(sum[:])

	tmpDir := t.TempDir()
	binPath := filepath.Join(tmpDir, "firmware-esp8266_4m-v1.8.0.bin")
	if err := os.WriteFile(binPath, payload, 0644); err != nil {
		t.Fatalf("write temp bin: %v", err)
	}

	var gotAuth, gotMD5, gotType string
	var gotBytes []byte
	var gotContentLen int64

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotAuth = r.Header.Get("Authorization")
		gotMD5 = r.Header.Get("X-File-MD5")
		gotType = r.URL.Query().Get("type")
		gotContentLen = r.ContentLength

		mr, err := r.MultipartReader()
		if err != nil {
			t.Errorf("MultipartReader error: %v", err)
			http.Error(w, err.Error(), 400)
			return
		}
		part, err := mr.NextPart()
		if err != nil {
			t.Errorf("NextPart error: %v", err)
			http.Error(w, err.Error(), 400)
			return
		}
		if part.FormName() != "firmware" {
			t.Errorf("expected form field 'firmware', got %q", part.FormName())
		}
		gotBytes, _ = io.ReadAll(part)
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"success":true,"message":"Flashed OK"}`))
	}))
	defer srv.Close()

	// Note: streamFirmwareToNode uses http://<host>/api/ota/upload; for host:port test we strip scheme and call directly
	hostPort := strings.TrimPrefix(srv.URL, "http://")
	rt := &Router{}
	// Inject via streamURL helper? cleanHostIP strips port; test cleanHostIP separately and exercise stream with exact host:port
	if cleanHostIP("192.168.1.31:51234") != "192.168.1.31" {
		t.Fatalf("cleanHostIP failed to strip ephemeral port")
	}
	msg, err := rt.streamFirmwareToURL(
		"http://"+hostPort+"/api/ota/upload?type=firmware",
		"admin", "admin123", binPath, filepath.Base(binPath), expectedMD5,
	)
	if err != nil {
		t.Fatalf("streamFirmwareToURL failed: %v", err)
	}
	if !strings.Contains(msg, "Flashed OK") {
		t.Fatalf("unexpected upload response: %q", msg)
	}
	if !strings.HasPrefix(gotAuth, "Basic ") {
		t.Fatalf("expected Basic Authorization header, got %q", gotAuth)
	}
	if gotMD5 != expectedMD5 {
		t.Fatalf("expected X-File-MD5=%s, got %s", expectedMD5, gotMD5)
	}
	if gotType != "firmware" {
		t.Fatalf("expected type=firmware, got %q", gotType)
	}
	if gotContentLen <= int64(len(payload)) {
		t.Fatalf("expected valid Content-Length > payload size, got %d", gotContentLen)
	}
	if string(gotBytes) != string(payload) {
		t.Fatalf("uploaded binary mismatch: got %d bytes, want %d", len(gotBytes), len(payload))
	}
}
