import { Directory, File, Paths } from "expo-file-system";

// The short file name is only a locator. The complete account scope is
// checked inside each record before reading or replacing anything.
function locator(key: string) {
  let a = 0,
    b = 7;
  for (const c of key) {
    a = Math.imul(a ^ c.charCodeAt(0), 16777619);
    b = (Math.imul(b, 31) + c.charCodeAt(0)) | 0;
  }
  return (a >>> 0).toString(16) + "-" + (b >>> 0).toString(16);
}
export function dailyStorage(scope: string) {
  const dir = new Directory(Paths.document, "daily-lessons-v1", locator(scope));
  const path = (key: string) => {
    if (!/^[a-z0-9-]{1,100}$/i.test(key)) throw Error("学习记录标识无效");
    return new File(dir, key + ".json");
  };
  const read = (key: string) => {
    const file = path(key);
    if (!file.exists) return null;
    const data = JSON.parse(file.textSync());
    if (data.owner !== scope || typeof data.value !== "string")
      throw Error("学习记录无法读取");
    return data.value as string;
  };
  return {
    read(key: string) {
      return read(key) ?? read(key + "-previous");
    },
    write(key: string, value: string) {
      dir.create({ intermediates: true, idempotent: true });
      const target = path(key),
        tmp = path(key + "-next"),
        backup = path(key + "-previous");
      if (target.exists) read(key);
      else if (backup.exists) read(key + "-previous");
      tmp.write(JSON.stringify({ owner: scope, value }));
      if (target.exists) {
        if (backup.exists) backup.delete();
        target.rename(backup.name);
      }
      tmp.rename(key + ".json");
    },
  };
}
export type DailyStorage = ReturnType<typeof dailyStorage>;
