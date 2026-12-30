import { dolly, type Shot } from '../../shots.ts';

export const shots: readonly Shot[] = [
  // Der Wunschkasten vor der gelben Post, daneben das Schaufenster
  dolly('post', 17, [8.8, 4, 8], [10.6, 2.8, 4.8], [13, 2, -3.6], [13, 2, -3.6], () => 0.9, { about: 'ort:post', zeigt: ['ding:wunschkasten'] }),
];
