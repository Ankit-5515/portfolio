"use client";

import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { Box3, Matrix4, Path, Quaternion, Shape, Vector2, Vector3, type Group, type InstancedMesh } from "three";

type Triplet = [number, number, number];
export const EXHIBIT_ANCHOR: Triplet = [0, 1.85, -2.2];

const stone = "#262728";
const metal = "#bbc4c9";
const darkMetal = "#434b51";
const shadowMetal = "#222a30";
const warmLight = "#e2dcca";

function Block({
  position = [0, 0, 0], size, color, glow = false, polished = false
}: {
  position?: Triplet;
  size: Triplet;
  color: string;
  glow?: boolean;
  polished?: boolean;
}) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      {glow ? <meshBasicMaterial color={color} toneMapped={false} /> : (
        <meshStandardMaterial color={color} roughness={polished ? .36 : .73} metalness={polished ? .37 : .08} />
      )}
    </mesh>
  );
}

function translate([x, y, z]: Triplet) {
  return new Matrix4().makeTranslation(x, y, z);
}

function Instances({ matrices, children }: { matrices: Matrix4[]; children: ReactNode }) {
  const ref = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices]);

  return <instancedMesh ref={ref} args={[undefined, undefined, matrices.length]}>{children}</instancedMesh>;
}

const wallSeams = [-4.1, -3.1, -2.1, -1.1, 0, 1.1, 2.1, 3.1, 4.1].map(x => translate([x, 2.65, -4.97]));
const floorSeams = [-3.45, -2.4, -1.2, 0, 1.2, 2.4, 3.6, 4.8, 6].map(z => translate([0, .004, z]));

export function GalleryStage({ accent }: { accent: string }) {
  return (
    <>
      <Block position={[0, -.14, 1.2]} size={[11, .28, 16.5]} color="#242525" />
      <Block position={[0, 2.65, -5.15]} size={[11, 5.3, .34]} color={stone} />
      <Block position={[0, .27, -4.95]} size={[10.5, .46, .07]} color="#1a1c1c" />
      <Instances matrices={wallSeams}>
        <boxGeometry args={[.023, 4.72, .024]} />
        <meshStandardMaterial color="#171818" roughness={.85} />
      </Instances>
      <Instances matrices={floorSeams}>
        <boxGeometry args={[10.9, .006, .009]} />
        <meshStandardMaterial color="#181919" roughness={.8} />
      </Instances>
      {[-4.92, 4.92].map(x => (
        <group key={x}>
          <Block position={[x, 2.65, -2.25]} size={[.34, 5.3, 5.45]} color="#202223" />
          <Block position={[x * .963, 2.67, -.85]} size={[.029, 3.82, .025]} color="#8a8579" glow />
        </group>
      ))}
      <Block position={[0, 5.12, -2.28]} size={[10.1, .32, 6.1]} color="#1b1d1e" />
      <Block position={[0, 4.95, -.86]} size={[7.3, .045, .66]} color="#252627" />
      <Block position={[0, 4.92, -.86]} size={[6.8, .026, .105]} color={warmLight} glow />
      <Block position={[-1.68, .01, 2.36]} size={[.018, .017, 4.35]} color="#77716a" glow />
      <Block position={[1.68, .01, 2.36]} size={[.018, .017, 4.35]} color="#77716a" glow />
      <Block position={[0, .075, -2.2]} size={[3.68, .15, 2.54]} color="#171819" />
      <Block position={[0, .41, -2.2]} size={[3.5, .52, 2.38]} color="#2a2c2d" />
      <Block position={[0, .705, -2.2]} size={[3.6, .07, 2.46]} color="#4a4d4c" polished />
      <Block position={[0, .28, -.997]} size={[2.96, .018, .015]} color={accent} glow />
    </>
  );
}

type Point = [number, number];

function silhouette(outline: Point[], cutout?: Point[]) {
  const shape = new Shape(outline.map(([x, y]) => new Vector2(x, y)));
  shape.closePath();
  if (cutout) {
    const hole = new Path(cutout.map(([x, y]) => new Vector2(x, y)));
    hole.closePath();
    shape.holes.push(hole);
  }
  return shape;
}

const aShape = silhouette(
  [[-1.48, -.8], [-.88, .8], [-.51, .8], [.07, -.8], [-.28, -.8], [-.39, -.46], [-.99, -.46], [-1.11, -.8]],
  [[-.88, -.16], [-.51, -.16], [-.695, .36]]
);
const kShape = silhouette([[.18, -.8], [.18, .8], [.5, .8], [.5, .16], [1.02, .8], [1.41, .8], [.81, .04], [1.45, -.8], [1.04, -.8], [.5, -.14], [.5, -.8]]);
const letterBevel = { depth: .27, bevelEnabled: true, bevelThickness: .04, bevelSize: .037, bevelSegments: 2, curveSegments: 4 };

function Monogram() {
  return (
    <group position={[-.06, 0, -.14]}>
      {[aShape, kShape].map((shape, index) => (
        <mesh key={index}>
          <extrudeGeometry args={[shape, letterBevel]} />
          <meshStandardMaterial color={metal} metalness={.47} roughness={.29} />
        </mesh>
      ))}
      <mesh position={[1.61, -.67, .13]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[.125, .125, .31, 20]} />
        <meshStandardMaterial color={metal} metalness={.47} roughness={.29} />
      </mesh>
    </group>
  );
}

function roundedOutline(width: number, height: number, radius: number) {
  const w = width / 2;
  const h = height / 2;
  const shape = new Shape();
  shape.moveTo(-w + radius, -h);
  shape.lineTo(w - radius, -h);
  shape.quadraticCurveTo(w, -h, w, -h + radius);
  shape.lineTo(w, h - radius);
  shape.quadraticCurveTo(w, h, w - radius, h);
  shape.lineTo(-w + radius, h);
  shape.quadraticCurveTo(-w, h, -w, h - radius);
  shape.lineTo(-w, -h + radius);
  shape.quadraticCurveTo(-w, -h, -w + radius, -h);
  return shape;
}

function Plate({ width, height, depth, radius, position, color }: {
  width: number; height: number; depth: number; radius: number; position?: Triplet; color: string;
}) {
  const shape = useMemo(() => roundedOutline(width, height, radius), [width, height, radius]);
  const edges = Math.min(depth * .2, .027);
  const extrusion = useMemo(() => ({
    depth, bevelEnabled: true, bevelThickness: edges, bevelSize: edges, bevelSegments: 1, curveSegments: 5
  }), [depth, edges]);

  return (
    <mesh position={position}>
      <extrudeGeometry args={[shape, extrusion]} />
      <meshStandardMaterial color={color} metalness={.31} roughness={.4} />
    </mesh>
  );
}

function ProductDisplay({ accent }: { accent: string }) {
  return (
    <group rotation={[-.08, -.12, .025]}>
      <group position={[.72, .1, -.39]} rotation={[0, .2, -.19]}>
        <Plate width={1.5} height={1.38} depth={.12} radius={.12} color={darkMetal} />
        <Block position={[.11, .29, .145]} size={[.68, .032, .022]} color={metal} />
        <Block position={[.28, -.33, .145]} size={[.35, .18, .023]} color={accent} />
      </group>
      <Plate width={2.2} height={1.72} depth={.18} radius={.18} position={[-.16, 0, -.12]} color={metal} />
      <Plate width={2.01} height={1.52} depth={.036} radius={.1} position={[-.16, 0, .092]} color={shadowMetal} />
      <Block position={[-.7, .29, .151]} size={[.56, .46, .03]} color={accent} polished />
      <Block position={[-.03, .43, .152]} size={[.62, .042, .025]} color="#d4d8d7" />
      <Block position={[-.13, .27, .151]} size={[.42, .029, .024]} color="#839191" />
      <Block position={[.12, -.38, .151]} size={[1.18, .19, .022]} color="#4f5b60" polished />
      <Block position={[-.7, -.38, .151]} size={[.36, .19, .022]} color="#728087" polished />
    </group>
  );
}

const terrainShape = silhouette([[-1.52, -.52], [-.89, .92], [.26, 1.03], [1.54, .43], [1.43, -.51], [.27, -1.02], [-.81, -.94]]);
const terrainEdges = { depth: .19, bevelEnabled: true, bevelThickness: .055, bevelSize: .08, bevelSegments: 1, curveSegments: 1 };

function ResearchStation({ accent }: { accent: string }) {
  return (
    <group rotation={[0, -.13, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -.94, 0]}>
        <extrudeGeometry args={[terrainShape, terrainEdges]} />
        <meshStandardMaterial color="#788991" roughness={.76} />
      </mesh>
      <Block position={[-.56, -.59, -.17]} size={[1.21, .31, .69]} color={metal} />
      <Block position={[-.56, -.4, -.17]} size={[1.28, .085, .77]} color="#e4e6e2" />
      <Block position={[-.56, -.55, .18]} size={[.99, .075, .024]} color="#354248" />
      <Block position={[.51, -.55, -.32]} size={[.77, .39, .69]} color="#b3bfca" />
      <Block position={[.52, -.34, -.32]} size={[.85, .065, .72]} color="#dce2df" />
      <Block position={[.51, -.51, .037]} size={[.49, .065, .015]} color="#34444e" />
      <Block position={[.03, -.59, -.29]} size={[.33, .23, .32]} color="#7a878c" />
      <group position={[.74, -.49, .41]} rotation={[-.37, 0, 0]}>
        <Block size={[.86, .065, .39]} color="#303f52" polished />
        <Block position={[0, .038, 0]} size={[.016, .014, .35]} color="#9babb4" />
        <Block position={[-.22, .038, 0]} size={[.016, .014, .35]} color="#9babb4" />
        <Block position={[.22, .038, 0]} size={[.016, .014, .35]} color="#9babb4" />
      </group>
      <mesh position={[-.74, -.1, -.38]}>
        <cylinderGeometry args={[.028, .04, .63, 8]} />
        <meshStandardMaterial color="#cbcfcd" metalness={.35} roughness={.35} />
      </mesh>
      <mesh position={[-.74, .22, -.38]}>
        <sphereGeometry args={[.075, 10, 7]} />
        <meshBasicMaterial color={accent} toneMapped={false} />
      </mesh>
    </group>
  );
}

const network: Triplet[] = [
  [-1.06, .58, .21], [-1.06, -.08, -.18], [-1.06, -.69, .26],
  [-.42, .77, -.16], [-.42, .05, .46], [-.42, -.65, -.34],
  [.39, .64, .27], [.39, -.03, -.45], [.39, -.72, .29],
  [1.06, .5, -.16], [1.06, -.38, .16]
];
const connections = [[0, 3], [0, 4], [1, 3], [1, 4], [1, 5], [2, 4], [2, 5], [3, 6], [3, 7], [4, 6], [4, 7], [4, 8], [5, 7], [5, 8], [6, 9], [6, 10], [7, 9], [7, 10], [8, 10]];
const nodeMatrices = network.map(translate);
const connectorMatrices = connections.map(([from, to]) => {
  const origin = new Vector3(...network[from]);
  const end = new Vector3(...network[to]);
  const direction = end.clone().sub(origin);
  const length = direction.length();
  return new Matrix4().compose(
    origin.lerp(end, .5),
    new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize()),
    new Vector3(1, length, 1)
  );
});

function NetworkSculpture({ accent }: { accent: string }) {
  return (
    <group rotation={[.11, -.2, .03]}>
      <Instances matrices={connectorMatrices}>
        <cylinderGeometry args={[.018, .018, 1, 5]} />
        <meshStandardMaterial color="#7b898d" roughness={.36} metalness={.24} />
      </Instances>
      <Instances matrices={nodeMatrices}>
        <sphereGeometry args={[.11, 12, 8]} />
        <meshStandardMaterial color={metal} metalness={.29} roughness={.35} />
      </Instances>
      <mesh position={network[4]}>
        <sphereGeometry args={[.154, 14, 10]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={.3} roughness={.3} />
      </mesh>
    </group>
  );
}

const chipPins = [-.69, -.42, -.14, .14, .42, .69].flatMap(y => [translate([-.98, y, .05]), translate([.98, y, .05])]);

function Processor({ accent }: { accent: string }) {
  return (
    <group rotation={[-.15, -.14, -.12]}>
      <Instances matrices={chipPins}>
        <boxGeometry args={[.29, .065, .16]} />
        <meshStandardMaterial color="#b2a58c" roughness={.36} metalness={.47} />
      </Instances>
      <Plate width={1.83} height={1.64} depth={.21} radius={.14} position={[0, 0, -.13]} color={darkMetal} />
      <Plate width={1.01} height={.87} depth={.1} radius={.1} position={[0, 0, .113]} color={metal} />
      <Plate width={.75} height={.63} depth={.059} radius={.07} position={[0, 0, .239]} color={shadowMetal} />
      <Block position={[0, 0, .309]} size={[.5, .017, .021]} color={accent} glow />
      <Block position={[0, -.12, .309]} size={[.34, .017, .021]} color="#7f8e95" />
      <Block position={[0, .12, .309]} size={[.34, .017, .021]} color="#7f8e95" />
    </group>
  );
}

const folios = [
  { x: -.79, y: -.12, z: -.08, angle: -.19, color: "#505e60" },
  { x: -.02, y: .04, z: .04, angle: -.06, color: "#837367" },
  { x: .71, y: -.04, z: -.03, angle: .16, color: "#3b4d59" }
];

function Archive({ accent }: { accent: string }) {
  return (
    <group rotation={[0, -.11, 0]}>
      {folios.map(({ x, y, z, angle, color }, index) => (
        <group key={x} position={[x, y, z]} rotation={[0, -.22, angle]}>
          <Block position={[.025, 0, 0]} size={[.57, 1.52, .36]} color="#c0bcb0" />
          <Plate width={.65} height={1.6} depth={.05} radius={.065} position={[0, 0, -.23]} color={color} />
          <Plate width={.65} height={1.6} depth={.056} radius={.065} position={[0, 0, .182]} color={color} />
          <Block position={[-.29, 0, .006]} size={[.075, 1.56, .44]} color={color} polished />
          <Block position={[-.025, -.45, .246]} size={[.33, .028, .009]} color={index === 1 ? accent : metal} />
        </group>
      ))}
    </group>
  );
}

function Partnership({ accent }: { accent: string }) {
  return (
    <group rotation={[.02, -.22, .02]}>
      <mesh position={[-.49, .02, .12]} rotation={[.13, -.29, -.2]} scale={[1.21, .86, 1]}>
        <torusGeometry args={[.72, .14, 10, 56]} />
        <meshStandardMaterial color={metal} metalness={.46} roughness={.29} />
      </mesh>
      <mesh position={[.47, .03, -.04]} rotation={[-.51, .74, .23]} scale={[1.21, .86, 1]}>
        <torusGeometry args={[.72, .14, 10, 56]} />
        <meshStandardMaterial color={accent} metalness={.33} roughness={.32} />
      </mesh>
    </group>
  );
}

function Biography({ accent }: { accent: string }) {
  return <group rotation={[0, -.12, 0]}>
    <Plate width={1.85} height={2.25} depth={.13} radius={.12} position={[0, 0, -.12]} color={darkMetal} />
    <mesh position={[0, .39, .15]}>
      <sphereGeometry args={[.39, 24, 18]} />
      <meshStandardMaterial color={metal} roughness={.46} metalness={.2} />
    </mesh>
    <mesh position={[0, -.43, .17]} scale={[.72, .47, .27]}>
      <sphereGeometry args={[1, 24, 18]} />
      <meshStandardMaterial color={metal} roughness={.46} metalness={.2} />
    </mesh>
    <Block position={[0, -.93, .08]} size={[.75, .045, .04]} color={accent} glow />
  </group>;
}

function Collection({ accent }: { accent: string }) {
  return <group rotation={[0, -.18, 0]}>
    {[-.86, 0, .86].map((x, index) => <group key={x} position={[x, index === 1 ? .12 : -.07, index === 1 ? .18 : -.12]}>
      <Plate width={.76} height={1.69} depth={.12} radius={.06} position={[0, 0, 0]} color={darkMetal} />
      <Block position={[0, .28, .075]} size={[.59, .69, .025]} color={index === 1 ? accent : metal} polished />
      {[0, 1, 2].map(line => <Block key={line} position={[0, -.24 - line * .14, .08]} size={[.52 - line * .06, .032, .015]} color={line === 0 ? metal : shadowMetal} />)}
    </group>)}
  </group>;
}

function EducationPath({ accent }: { accent: string }) {
  return <group rotation={[0, -.2, 0]}>
    {[0, 1, 2, 3].map(step => <group key={step} position={[-.81 + .54 * step, -.75 + .35 * step, 0]}>
      <Block size={[.53, .28, 1.05]} color={step % 2 ? darkMetal : metal} polished />
      <Block position={[0, .16, .36]} size={[.45, .03, .045]} color={accent} glow />
      <Block position={[0, .04, .54]} size={[.37, .025, .015]} color={warmLight} />
    </group>)}
    <mesh position={[.81, .73, 0]}>
      <cylinderGeometry args={[.10, .10, .52, 16]} />
      <meshStandardMaterial color={metal} metalness={.4} roughness={.4} />
    </mesh>
    <mesh position={[.81, 1.03, 0]} rotation={[0, .35, 0]}>
      <boxGeometry args={[.69, .1, .69]} />
      <meshStandardMaterial color={accent} metalness={.3} roughness={.35} />
    </mesh>
  </group>;
}

function DocumentSculpture({ accent }: { accent: string }) {
  return <group rotation={[0, -.12, 0]}>
    <Plate width={1.64} height={2.14} depth={.12} radius={.09} position={[0, 0, 0]} color={metal} />
    <Block position={[-.42, .67, .07]} size={[.32, .30, .025]} color={accent} polished />
    {[.7, .53, .21, .03, -.15, -.45, -.63, -.81].map((y, i) => <Block key={y} position={[i < 2 ? .27 : 0, y, .08]} size={[i < 2 ? .63 : 1.19 - (i % 3) * .14, .035, .022]} color={darkMetal} />)}
  </group>;
}

function AchievementSculpture({ accent }: { accent: string }) {
  return <group>
    <mesh position={[0, .15, 0]}>
      <torusGeometry args={[.65, .14, 14, 40]} />
      <meshStandardMaterial color={metal} metalness={.5} roughness={.31} />
    </mesh>
    <mesh position={[0, .15, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[.56, .56, .16, 32]} />
      <meshStandardMaterial color={accent} metalness={.33} roughness={.35} />
    </mesh>
    <Block position={[0, -.65, 0]} size={[.3, .45, .22]} color={darkMetal} />
    <Block position={[0, -.95, 0]} size={[1.15, .18, .72]} color={metal} polished />
  </group>;
}

function OverviewSculpture({ accent }: { accent: string }) {
  return <group rotation={[0, -.23, 0]}>
    {Array.from({length: 6}, (_, index) => {
      const x = (index % 3 - 1) * .64;
      const y = Math.floor(index / 3) * .65 - .35;
      return <group key={index} position={[x, y, 0]}>
        <Plate width={.56} height={.56} depth={.17 + (index % 3) * .08} radius={.07} position={[0, 0, 0]} color={index === 4 ? accent : metal} />
        <Block position={[0, -.13, .22]} size={[.26, .035, .03]} color={darkMetal} />
      </group>;
    })}
  </group>;
}

function Exhibit({ slug, accent }: { slug: string; accent: string }) {
  switch (slug.replace(/^(section-[a-z]+)-\d+$/, "$1")) {
    case "atrium": return <Monogram />;
    case "product": return <ProductDisplay accent={accent} />;
    case "research": return <ResearchStation accent={accent} />;
    case "intelligence": return <NetworkSculpture accent={accent} />;
    case "studio": return <Processor accent={accent} />;
    case "archive": return <Archive accent={accent} />;
    case "collaboration": return <Partnership accent={accent} />;
    case "section-about": return <Biography accent={accent} />;
    case "section-work": return <Collection accent={accent} />;
    case "section-education": return <EducationPath accent={accent} />;
    case "section-resume": return <DocumentSculpture accent={accent} />;
    case "section-achievements": return <AchievementSculpture accent={accent} />;
    case "section-portfolio": return <OverviewSculpture accent={accent} />;
    case "section-skills": return <Processor accent={accent} />;
    case "section-experience": return <Archive accent={accent} />;
    case "section-contact": return <Partnership accent={accent} />;
    default: return (
      <mesh rotation={[.25, .32, .16]}>
        <octahedronGeometry args={[1.04]} />
        <meshStandardMaterial color={accent} metalness={.38} roughness={.33} />
      </mesh>
    );
  }
}

export function RoomSculpture({ slug, accent, onSelect }: { slug: string; accent: string; onSelect: () => void }) {
  const sculpture = useRef<Group>(null);
  useLayoutEffect(() => {
    const group = sculpture.current;
    if (!group) return;
    group.position.setY(0);
    group.updateWorldMatrix(true, true);
    const bottom = new Box3().setFromObject(group, true).min.y;
    if (Number.isFinite(bottom)) group.position.setY(.74 - bottom);
  }, [slug]);
  return <group ref={sculpture} onClick={onSelect}><Exhibit slug={slug} accent={accent} /></group>;
}
