import { requireOptionalNativeModule } from "expo-modules-core";

type NoisyModule = Readonly<{
  addListener(event: "onAudioBecomingNoisy", listener: () => void): { remove(): void };
}>;

/**
 * Calls `listener` when headphones are unplugged on Android (#498). iOS has no such
 * module because expo-audio already pauses there; builds made before it do nothing.
 */
export function onHeadphonesUnplugged(listener: () => void): () => void {
  const subscription = requireOptionalNativeModule<NoisyModule>("CitywalkAudioNoisy")
    ?.addListener("onAudioBecomingNoisy", listener);
  return () => subscription?.remove();
}
