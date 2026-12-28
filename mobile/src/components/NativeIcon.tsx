import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { Platform, useWindowDimensions } from "react-native";

import { colors } from "../design/tokens";

export function NativeIcon({
  ios,
  android,
  color = colors.text,
  size = 22,
}: Readonly<{
  ios: Extract<SymbolViewProps["name"], string>;
  android: NonNullable<Extract<SymbolViewProps["name"], object>["android"]>;
  color?: string;
  size?: number;
}>) {
  const { fontScale } = useWindowDimensions();
  // Android draws symbols as text, so large system text grows the glyph past its
  // fixed box and clips it. Draw it at size / fontScale so it lands at exactly `size`.
  const scale = Platform.OS === "android" && fontScale > 1 ? fontScale : 1;
  return (
    <SymbolView
      name={{ ios, android, web: android }}
      size={size / scale}
      style={scale > 1 ? { width: size, height: size, alignItems: "center", justifyContent: "center" } : undefined}
      tintColor={color}
    />
  );
}
