import { featureIcons, type FeatureIconName } from "./icons";

/** Feature glyphs — animated on hover of the nearest <HoverGroup>. */
export function FeatureIcon({ name, className }: { name: FeatureIconName; className?: string }) {
  const Icon = featureIcons[name];
  return <Icon className={className} />;
}
