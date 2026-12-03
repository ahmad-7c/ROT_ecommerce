import { Archivo } from 'next/font/google';

/**
 * Headline face for the seller side. Downloaded at build time and served from
 * our own domain. Do not import it under /c: the customer page stays light.
 */
export const display = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo', display: 'swap' });
