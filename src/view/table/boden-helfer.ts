import { rechneBoden } from './boden.ts';

const b = rechneBoden();
(self as unknown as Worker).postMessage(b, Object.values(b).map((a) => a.buffer));
