export type PlanLanguage = 'es' | 'en'

const SAMPLE_PLAN: Record<PlanLanguage, string> = {
  es: `## 📋 Resumen

Con 14 nudos entrando a 45° por la amura y marejadilla, el barco está en su rango de confort: fuerza 4 con ceñida abierta permite llevar toda la lona sin rizos y trabajar con bolsa de potencia. La prioridad es sacar el máximo de ceñida con el barco adrizado a 15–20°, sin que la escora se coma la pala del timón ni el barco abata.

## ⛵ Vela mayor

- Cazar el **pajarín** hasta quitar las arrugas del pujamen: menos bolsa abajo da ángulo de ceñida.
- Tensar el **cunningham** justo hasta que desaparezca la arruga del grátil, sin pasarse: a fuerza 4 la bolsa debe quedar centrada.
- Subir el carro del **traveller** unos 5 cm a barlovento para mantener la botavara centrada sin cerrar la baluma.
- Cazar la **escota** hasta que el catavientos de sotavento de la baluma quede casi quieto y el de barlovento levante un poco.
- Vigilar la baluma con los **sables**: si flamea, cazar un punto más de escota.

## 🔺 Foque / Genoa

- Carro de escota un centímetro por delante de la posición neutra: con 45° el foque necesita algo más de tensión de baluma.
- Cazar a winche hasta que los dos **catavientos** del foque, barlovento y sotavento, queden paralelos.
- No enrollar nada: a fuerza 4 el genoa entero trabaja y acelera el flujo sobre la mayor.
- Revisar que el puño de escota no roce el guardamancebo al cazar.

## 🏗️ Mástil y jarcia

- **Backstay** flojo: con 14 nudos conviene bolsa en la mayor para tener potencia, no un palo recto.
- **Obenques** de barlovento firmes, sin holgura al puño; los de sotavento pueden quedar algo flojos.
- Comprobar la tensión del **stay** de proa: si el enrollador cabecea con las olas, dar dos vueltas al tensor.

## 👥 Tripulación

- El patrón a sotavento, con la caña o la rueda, mirando los catavientos y no la proa.
- Un tripulante fijo en la escota del foque, listo para filar en las rachas.
- Otro en la escota de mayor y el traveller, sentado a barlovento para adrizar.
- El resto del peso a barlovento y a proa del través.

## ⚠️ Seguridad

- Escora objetivo 15–20°: por encima de 25° el barco abate y se pierde la ceñida.
- Chalecos puestos si hay olas y **arnés** enganchado de noche o por encima de fuerza 5.
- Si el viento se instala en 18 nudos, tomar el primer rizo antes de que la escora pase de 25°.`,
  en: `## 📋 Summary

With 14 knots coming in at 45° off the bow and a slight sea, the boat is in its comfort range: force 4 on a close reach lets you carry the full sail plan without reefs and work with a powerful draft. The priority is to get the most out of the upwind leg with the boat upright at 15–20°, without the heel eating the rudder blade or the boat sliding sideways.

## ⛵ Mainsail

- Trim the **outhaul** until the wrinkles along the foot disappear: less draft down low gives pointing angle.
- Tension the **cunningham** just until the luff wrinkle goes, no more: at force 4 the draft should stay centred.
- Move the **traveller** car about 5 cm to windward to keep the boom centred without stalling the leech.
- Trim the **sheet** until the leeward leech telltale is almost still and the windward one lifts slightly.
- Watch the leech along the **battens**: if it flutters, trim one more notch of sheet.

## 🔺 Jib / Genoa

- Sheet lead one centimetre forward of neutral: at 45° the jib needs a little more leech tension.
- Trim on the winch until both **telltales** on the jib, windward and leeward, run parallel.
- Do not furl anything: at force 4 the full genoa works and keeps the flow attached over the mainsail.
- Check that the clew does not rub the lifeline when trimmed in.

## 🏗️ Mast and rigging

- **Backstay** eased: at 14 knots you want draft in the mainsail for power, not a straight mast.
- **Shrouds** to windward firm, with no slack at the chainplate; the leeward ones can be slightly loose.
- Check the **forestay** tension: if the furler pumps with the waves, take two turns on the turnbuckle.

## 👥 Crew

- Helm to leeward with the tiller or the wheel, eyes on the telltales, not on the bow.
- One crew member permanently on the jib sheet, ready to ease in the puffs.
- Another on the mainsheet and traveller, sitting to windward to keep the boat flat.
- The rest of the weight to windward and forward of the beam.

## ⚠️ Safety

- Target heel 15–20°: above 25° the boat slides sideways and you lose the upwind angle.
- Lifejackets on if there is sea running, and **harness** clipped on at night or above force 5.
- If the wind settles at 18 knots, take the first reef before the heel passes 25°.`,
}

export function getSamplePlan(lang: string): string {
  return lang === 'en' ? SAMPLE_PLAN.en : SAMPLE_PLAN.es
}
