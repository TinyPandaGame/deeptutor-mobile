import { useEffect, useRef, useState } from "react";
import { AppState, Keyboard, Linking, Modal, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { CameraView, useCameraPermissions } from "expo-camera";
import { scannedConnection } from "../lib/connection";
import { Button, Heading, Page, useUiTheme } from "../ui";
import type { ConnectionScannerProps } from "./ConnectionScanner";

export default function ConnectionScanner({ kind, disabled, onScan }: ConnectionScannerProps) {
  const [open, setOpen] = useState(false);

  return <>
    <Button title="扫码填地址" icon="qr-code-outline" secondary disabled={disabled} onPress={() => {
      Keyboard.dismiss();
      setOpen(true);
    }} />
    {open && <Scanner kind={kind} close={() => setOpen(false)} onScan={onScan} />}
  </>;
}

function Scanner({ kind, close, onScan }: Pick<ConnectionScannerProps, "kind" | "onScan"> & { close: () => void }) {
  const { C, s } = useUiTheme();
  const { height } = useWindowDimensions();
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [foreground, setForeground] = useState(AppState.currentState !== "background" && AppState.currentState !== "inactive");
  const [permissionError, setPermissionError] = useState("");
  const [mountError, setMountError] = useState(false);
  const [scanError, setScanError] = useState("");
  const [requesting, setRequesting] = useState(false);
  const closed = useRef(false);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => {
      setForeground(state === "active");
      if (state === "active") void getPermission().catch(() => setPermissionError("无法读取相机权限，请重试。"));
    });
    return () => subscription.remove();
  }, [getPermission]);

  function dismiss() {
    closed.current = true;
    close();
  }

  function scan(data: string) {
    if (closed.current || !foreground) return;
    try {
      const result = scannedConnection(data, kind);
      dismiss();
      onScan(result);
    } catch (error) {
      setScanError((error as Error).message);
    }
  }

  async function allowCamera() {
    setRequesting(true);
    setPermissionError("");
    try { await requestPermission(); }
    catch { setPermissionError("无法请求相机权限，请重试。"); }
    finally { setRequesting(false); }
  }

  return <Modal animationType="slide" onRequestClose={dismiss}>
    <SafeAreaProvider>
      <Page>
        <Heading title="扫码填地址" sub="请对准电脑上显示的 DeepTutor 连接二维码" />
        <View style={[s.card, { gap: 14 }]}>
          {permission?.granted && !mountError ? <>
            <View style={[styles.preview, { height: Math.min(400, Math.max(160, height * 0.5)) }]}>
              {foreground && <CameraView facing="back" style={StyleSheet.absoluteFill} barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                onBarcodeScanned={({ data }) => scan(data)} onMountError={() => setMountError(true)} />}
              <View pointerEvents="none" style={styles.guideContainer}>
                <View style={styles.guide} />
              </View>
            </View>
            {scanError ? <Text accessibilityRole="alert" style={{ color: C.danger }}>{scanError}</Text> : null}
          </> : mountError ? <>
            <Text accessibilityRole="alert" style={s.text}>无法启动相机，请重试或返回手动输入地址。</Text>
            <Button title="重试相机" secondary onPress={() => setMountError(false)} />
          </> : <>
            <Text style={s.text}>相机仅在此页面读取连接二维码。</Text>
            {permission && !permission.canAskAgain ? <Button title="打开系统设置" secondary onPress={() => {
              void Linking.openSettings().catch(() => setPermissionError("请在 Android 设置中为 DeepTutor 开启相机权限。"));
            }} /> : <Button title="允许相机" secondary busy={requesting} onPress={() => void allowCamera()} />}
            {permissionError ? <Text accessibilityRole="alert" style={{ color: C.danger }}>{permissionError}</Text> : null}
          </>}
          <Button title="返回手动输入" secondary onPress={dismiss} />
        </View>
      </Page>
    </SafeAreaProvider>
  </Modal>;
}

const styles = StyleSheet.create({
  preview: { width: "100%", maxWidth: 460, alignSelf: "center", overflow: "hidden", borderRadius: 18, backgroundColor: "#171717" },
  guideContainer: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  guide: { height: "72%", maxWidth: "80%", aspectRatio: 1, borderWidth: 2, borderColor: "#FFFFFF", borderRadius: 18 },
});
