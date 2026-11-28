const DEG = Math.PI / 180

export function apparentWind(
  trueWindSpeedKnots: number,
  trueWindAngleDeg: number,
  boatSpeedKnots: number,
): { speedKnots: number; angleDeg: number } {
  const twa = trueWindAngleDeg * DEG
  const aws = Math.sqrt(
    trueWindSpeedKnots * trueWindSpeedKnots +
      boatSpeedKnots * boatSpeedKnots +
      2 * trueWindSpeedKnots * boatSpeedKnots * Math.cos(twa),
  )
  const awa = Math.atan2(
    trueWindSpeedKnots * Math.sin(twa),
    trueWindSpeedKnots * Math.cos(twa) + boatSpeedKnots,
  )
  return { speedKnots: aws, angleDeg: Math.abs(awa) / DEG }
}

export function trueWind(
  apparentWindSpeedKnots: number,
  apparentWindAngleDeg: number,
  boatSpeedKnots: number,
): { speedKnots: number; angleDeg: number } {
  const awa = apparentWindAngleDeg * DEG
  const tws = Math.sqrt(
    apparentWindSpeedKnots * apparentWindSpeedKnots +
      boatSpeedKnots * boatSpeedKnots -
      2 * apparentWindSpeedKnots * boatSpeedKnots * Math.cos(awa),
  )
  const twa = Math.atan2(
    apparentWindSpeedKnots * Math.sin(awa),
    apparentWindSpeedKnots * Math.cos(awa) - boatSpeedKnots,
  )
  return { speedKnots: tws, angleDeg: Math.abs(twa) / DEG }
}

export function vmg(boatSpeedKnots: number, trueWindAngleDeg: number): number {
  return boatSpeedKnots * Math.cos(trueWindAngleDeg * DEG)
}

export function vmgDownwind(boatSpeedKnots: number, trueWindAngleDeg: number): number {
  return boatSpeedKnots * Math.cos((180 - trueWindAngleDeg) * DEG)
}
