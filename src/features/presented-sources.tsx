import { Text, View } from "react-native";
import { PrivateImage } from "../components/PrivateImage";
import type { PresentedPage } from "../lib/presented-sources";
import { useUiTheme } from "../ui";

export function PresentedSourcePages({ pages }: { pages: readonly PresentedPage[] }) {
  const { s } = useUiTheme();
  if (!pages.length) return null;
  return <View style={{ gap: 12, marginVertical: 8 }}>
    {pages.map(({ path, title }) => <View key={path} style={{ gap: 6 }}>
      <Text style={s.muted}>{title}</Text>
      <PrivateImage path={path} format="png" />
    </View>)}
  </View>;
}
