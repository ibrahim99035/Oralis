import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls, Environment } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useDentalStore, activeCase } from "@/store/dental-store";
import { buildArchGroup } from "@/lib/dental/build-arch";
import { applyDentalData } from "@/lib/dental/apply-data";
import { Button } from "@/components/ui/button";
import { Camera, RotateCcw } from "lucide-react";

function Scene({ canvasRef }: { canvasRef: React.MutableRefObject<HTMLCanvasElement | null> }) {
  const { gl } = useThree();
  useEffect(() => {
    canvasRef.current = gl.domElement;
  }, [gl, canvasRef]);

  const c = useDentalStore(activeCase);
  const selectedFdi = useDentalStore((s) => s.selectedFdi);
  const arch = useDentalStore((s) => s.arch);
  const selectTooth = useDentalStore((s) => s.selectTooth);

  const upper = useMemo(() => buildArchGroup("upper"), []);
  const lower = useMemo(() => buildArchGroup("lower"), []);
  const root = useRef<THREE.Group>(null);

  useEffect(() => {
    if (!c || !root.current) return;
    applyDentalData(root.current, c, selectedFdi);
  }, [c, selectedFdi]);

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const fdi = (e.object as THREE.Mesh).userData?.fdi as string | undefined;
    if (fdi) selectTooth(fdi);
  };

  if (!c) return null;

  return (
    <group ref={root} onClick={onClick}>
      {(arch === "upper" || arch === "both") && <primitive object={upper} />}
      {(arch === "lower" || arch === "both") && <primitive object={lower} />}
    </group>
  );
}

export function Viewer3D() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controlsRef = useRef<any>(null);

  const screenshot = () => {
    const cnv = canvasRef.current;
    if (!cnv) return;
    const url = cnv.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `dentalviz-${Date.now()}.png`;
    a.click();
  };

  const resetView = () => controlsRef.current?.reset();

  return (
    <div className="relative h-full w-full">
      <Canvas
        camera={{ position: [0, 10, 70], fov: 35 }}
        gl={{ preserveDrawingBuffer: true, antialias: true }}
        dpr={[1, 2]}
      >
        <color attach="background" args={["#0b1220"]} />
        <ambientLight intensity={0.4} />
        <directionalLight position={[10, 20, 15]} intensity={1.1} />
        <directionalLight position={[-15, -5, -10]} intensity={0.3} color="#22d3ee" />
        <Suspense fallback={null}>
          <Scene canvasRef={canvasRef} />
          <Environment preset="studio" />
        </Suspense>
        <OrbitControls
          ref={controlsRef}
          enableDamping
          dampingFactor={0.08}
          minDistance={20}
          maxDistance={140}
        />
      </Canvas>

      {/* Minimal overlay controls */}
      <div className="absolute right-4 top-4 flex flex-col gap-2">
        <Button size="icon" variant="secondary" onClick={resetView} title="Reset view">
          <RotateCcw className="h-4 w-4" />
        </Button>
        <Button size="icon" variant="secondary" onClick={screenshot} title="Screenshot">
          <Camera className="h-4 w-4" />
        </Button>
      </div>

      <div className="absolute bottom-4 left-4 select-none text-xs uppercase tracking-[0.18em] text-muted-foreground">
        Drag to orbit · Scroll to zoom · Click a tooth
      </div>

      {/*
        REAL MODELS:
        Drop GLB files at public/models/upper-denture.glb and
        public/models/lower-denture.glb with meshes named tooth_<FDI>,
        gingiva_upper, gingiva_lower, denture_base. Then replace buildArchGroup
        with useGLTF(...) and pass the loaded scene root to applyDentalData.
      */}
    </div>
  );
}
