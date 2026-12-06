import '@react-three/fiber';

declare module '@react-three/fiber' {
  interface ThreeElements {
    group: JSX.IntrinsicElements['group'];
    mesh: JSX.IntrinsicElements['mesh'];
    meshStandardMaterial: JSX.IntrinsicElements['meshStandardMaterial'];
    meshBasicMaterial: JSX.IntrinsicElements['meshBasicMaterial'];
    ambientLight: JSX.IntrinsicElements['ambientLight'];
    directionalLight: JSX.IntrinsicElements['directionalLight'];
    planeGeometry: JSX.IntrinsicElements['planeGeometry'];
    boxGeometry: JSX.IntrinsicElements['boxGeometry'];
    sphereGeometry: JSX.IntrinsicElements['sphereGeometry'];
    cylinderGeometry: JSX.IntrinsicElements['cylinderGeometry'];
    coneGeometry: JSX.IntrinsicElements['coneGeometry'];
    ringGeometry: JSX.IntrinsicElements['ringGeometry'];
    circleGeometry: JSX.IntrinsicElements['circleGeometry'];
    line: JSX.IntrinsicElements['line'];
    lineBasicMaterial: JSX.IntrinsicElements['lineBasicMaterial'];
  }
}

export {};
