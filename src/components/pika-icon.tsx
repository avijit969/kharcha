import { createElement, type ReactNode } from "react";
import Svg, { G, Path } from "react-native-svg";

/**
 * Pikaicons (https://pikaicons.com, MIT), the set the Magicwebs dashboard
 * uses. `@pikaicons/core-free` ships each icon as plain data,
 * `[tag, attributes, children?]` nodes on a 24x24 grid, so it renders here
 * with react-native-svg; `currentColor` becomes the `color` prop.
 */

type Node = readonly [string, Readonly<Record<string, string | number>>, (readonly Node[])?];
export type PikaIconData = readonly Node[];

const TAGS: Record<string, typeof Path | typeof G> = { path: Path, g: G };

function renderNode([tag, attrs, children]: Node, key: number, color: string): ReactNode {
  const component = TAGS[tag];
  if (!component) return null;
  const props: Record<string, unknown> = { key };
  for (const [name, value] of Object.entries(attrs)) {
    props[name] = value === "currentColor" ? color : value;
  }
  return createElement(
    component as React.ComponentType<Record<string, unknown>>,
    props,
    children?.map((child, index) => renderNode(child, index, color))
  );
}

export function PikaIcon({ icon, size = 24, color }: { icon: PikaIconData; size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {icon.map((node, index) => renderNode(node, index, color))}
    </Svg>
  );
}
