import type { ComponentType } from "react";
import type { Connection } from "../lib/connection";

export type ConnectionScannerProps = {
  kind: Connection["kind"];
  disabled: boolean;
  onScan: (scanned: Connection) => void;
};

const ConnectionScanner: ComponentType<ConnectionScannerProps> = () => null;
export default ConnectionScanner;
