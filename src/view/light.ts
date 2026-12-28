import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/math.ts';

/** Was am Himmel los ist. Alles 0 bis 1, `hour` 0 bis 24. */
export type Sky = { hour: number; daylight: number; cloud: number; snowfall: number };

/**
 * Lichtstimmung zu Stunde und Wetter. Einzige Stelle, an der Sonne, Himmel, Dunst, Belichtung und Zimmerlicht
 * entstehen. Die Werte der tiefen Nacht sind die bisherigen.
 */
export class Mood {
  /** Vom Tisch zur Sonne, Länge 1 */
  readonly sunDir = new THREE.Vector3();
  readonly sun = new THREE.Color();
  sunPower = 0;
  readonly sky = new THREE.Color();
  readonly ground = new THREE.Color();
  skyPower = 0;
  readonly mist = new THREE.Color();
  readonly haze = new THREE.Color();
  exposure = 1;
  /** Flecken von Sonne oder Mond und Tageshelle im Zimmer */
  readonly roomSun = new THREE.Color();
  readonly roomSky = new THREE.Color();
  /** Himmel vor den Fenstern des Zimmers: oben, am Horizont */
  readonly outTop = new THREE.Color();
  readonly outLow = new THREE.Color();

  set({ hour, daylight: day, cloud, snowfall }: Sky): this {
    const t = clamp((hour - 6.6) / 11), high = Math.sin(t * Math.PI), low = (1 - high) ** 2;
    // Verhangen heißt: weiches, kühles Licht von überall. Bei Schneefall noch heller und flacher.
    const veil = clamp(cloud * 0.95 + snowfall * 0.25), clear = 1 - veil;
    if (day > 0.01) {
      // Wintersonne: steigt nie über 36 Grad und wandert von hinten links nach vorn rechts. Das Streiflicht formt den Schnee.
      // Mittags bleibt sie bis zu 30 Grad zurück, sonst stünde sie hinter der Kamera und Berge und Dächer wirkten flach. Sie läuft dabei nie rückwärts.
      const a = lerp(-1.45, 1.05, t) - 0.55 * smooth(8.5, 12.5, hour) * (1 - smooth(12.5, 15.1, hour)), e = lerp(0.2, 0.63, high);
      this.sunDir.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
      // Morgens etwas rosiger. Golden wird es schon am Nachmittag, solange noch viel Sonne auf dem Tisch liegt.
      const warm = Math.max(low, 0.86 * smooth(14.2, 16.5, hour));
      this.sun.setRGB(1, lerp(0.9, hour < 12 ? 0.43 : 0.45, warm), lerp(0.74, hour < 12 ? 0.22 : 0.08, warm));
      // Tiefe Sonne trifft den Boden flach; etwas mehr Kraft hält Morgen und Abend golden statt grau.
      this.sunPower = (4.8 + 4.2 * low) * smooth(0.01, 0.3, day) * lerp(1, 0.13, veil);
    } else {
      this.sunDir.set(-90, 150, -40).normalize();
      this.sun.setRGB(0.55, 0.68, 1);
      this.sunPower = 0.62 * smooth(0.01, 0, day) * (1 - cloud * 0.6) * smooth(0, 1.2, Math.min(Math.abs(hour - 6.4), Math.abs(hour - 17.6) + 0.2));
    }
    // Himmelslicht läuft ohne Sprung von der Nacht in den Tag. Wenn der Mond geht und die Sonne noch fehlt, trägt die blaue Stunde, nie dunkler als um Mitternacht.
    const k = smooth(0, 0.15, day), blue = Math.max(smooth(5, 6.3, hour) * (1 - smooth(6.6, 7.4, hour)), smooth(16.8, 17.5, hour) * (1 - smooth(17.7, 19, hour)));
    // Abends blauer als morgens: Neben goldenem Schnee brauchen die Schatten kühles Licht.
    this.sky.setRGB(0.36, 0.47, 0.78).lerp(new THREE.Color(lerp(0.5, 0.8, veil), lerp(0.66, 0.86, veil), lerp(1, 0.97, veil)).lerp(new THREE.Color(hour < 12 ? 0.66 : 0.46, hour < 12 ? 0.62 : 0.58, 1), low * clear * 0.6), k).lerp(new THREE.Color(0.55, 0.52, 1), blue * lerp(0.7, 0.2, veil));
    this.ground.setRGB(0.2, 0.2, 0.32).lerp(new THREE.Color(0.5, 0.45, 0.44), k).lerp(new THREE.Color(0.52, 0.34, 0.36), blue * lerp(0.6, 0.2, veil));
    this.skyPower = lerp(0.3, lerp(1.08, 2.05, veil), smooth(0, 0.8, day)) + blue * lerp(0.44, 0.28, veil);
    const glow = low * clear * day;
    this.mist.setRGB(lerp(0.05, 0.7, day), lerp(0.065, 0.75, day), lerp(0.11, 0.84, day)).lerp(new THREE.Color(0.85, 0.56, 0.42), glow * 0.45);
    this.haze.setRGB(lerp(0.03, 0.42, day), lerp(0.042, 0.5, day), lerp(0.08, 0.64, day)).lerp(new THREE.Color(0.72, 0.44, 0.34), glow * 0.5);
    this.exposure = lerp(1.32, 1 + veil * 0.12, smooth(0, 0.5, day));
    const d = smooth(0.02, 0.7, day);
    // Nachts zeichnet der Mond die Fenster auf die Dielen; er kommt und geht mit seinem Licht auf dem Tisch.
    if (day > 0.01) this.roomSun.copy(this.sun).multiplyScalar(1.5 * d * clear);
    else this.roomSun.setRGB(0.3, 0.435, 0.78).multiplyScalar(this.sunPower);
    this.roomSky.copy(this.sky).lerp(new THREE.Color(1, 0.86, 0.68), 0.42 + 0.25 * clear).multiplyScalar(d * lerp(0.95, 0.8, veil));
    this.outTop.setRGB(0.008, 0.016, 0.05).lerp(new THREE.Color().setRGB(lerp(0.2, 0.55, veil), lerp(0.4, 0.61, veil), lerp(0.78, 0.7, veil)), d);
    this.outLow.setRGB(0.02, 0.035, 0.09).lerp(new THREE.Color().setRGB(lerp(0.62, 0.66, veil), lerp(0.76, 0.7, veil), lerp(0.92, 0.76, veil)), d).lerp(new THREE.Color(1.0, 0.45, 0.2), smooth(0.02, 0.3, day) * low * clear * 0.75);
    // Der Himmel im Fenster färbt sich früher als das Licht auf dem Tisch: ab halb drei golden, zur Dämmerung rosa.
    const eve = smooth(14.2, 16.4, hour) * clear, dawn = (1 - smooth(7.2, 9, hour)) * clear;
    this.outLow.lerp(new THREE.Color(1.05, 0.5, 0.2), Math.max(eve * 0.85, dawn * 0.6) * d);
    this.outTop.lerp(new THREE.Color(0.52, 0.34, 0.5), Math.max(eve * 0.75, dawn * 0.45) * d);
    this.roomSky.lerp(new THREE.Color(1.05, 0.62, 0.4).multiplyScalar(0.8 * d), eve * 0.45);
    return this;
  }
}
