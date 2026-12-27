import { forge, type Order } from './forge.ts';

const port = self as unknown as Worker;
port.onmessage = (e: MessageEvent<{ key: string; order: Order; rate: number }>) => {
  const { key, order, rate } = e.data;
  const ware = forge(order, rate);
  port.postMessage({ key, ware }, ware.data.map((d) => d.buffer));
};
