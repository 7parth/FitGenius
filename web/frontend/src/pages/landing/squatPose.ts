// Joint heights in the story atlas's centered, 2.7-unit coordinate system.
// Build the chain upward from the ankle so shoes never slide during the rep.
const ankle = -1.23;
const knee = -0.65;
const hip = -0.02;
const shoulder = 0.81;

export function squatPose(depth: number) {
  const shin = 0.53 * depth;
  const thigh = -1.2 * depth;
  const spine = 0.59 * depth;
  const arm = -0.95 * depth;
  const shinCos = Math.cos(shin),
    shinSin = Math.sin(shin);
  const thighCos = Math.cos(thigh),
    thighSin = Math.sin(thigh);
  const spineCos = Math.cos(spine),
    spineSin = Math.sin(spine);
  const kneeY = ankle + (knee - ankle) * shinCos;
  const kneeZ = (knee - ankle) * shinSin;
  const hipY = kneeY + (hip - knee) * thighCos;
  const hipZ = kneeZ + (hip - knee) * thighSin;
  const shoulderY = hipY + (shoulder - hip) * spineCos;
  const shoulderZ = hipZ + (shoulder - hip) * spineSin;
  function segment(
    pivot: number,
    y: number,
    z: number,
    cos: number,
    sin: number,
  ) {
    return { cos, sin, dy: y - pivot * cos, dz: z - pivot * sin };
  }
  const foot = segment(0, 0, 0, 1, 0);
  const calf = segment(ankle, ankle, 0, shinCos, shinSin);
  const quad = segment(knee, kneeY, kneeZ, thighCos, thighSin);
  const trunk = segment(hip, hipY, hipZ, spineCos, spineSin);
  const reach = segment(
    shoulder,
    shoulderY,
    shoulderZ,
    Math.cos(arm),
    Math.sin(arm),
  );
  return (y: number, isArm: boolean) => {
    if (isArm && y < shoulder) return reach;
    if (y >= hip) return trunk;
    if (y >= knee) return quad;
    return y >= ankle ? calf : foot;
  };
}
