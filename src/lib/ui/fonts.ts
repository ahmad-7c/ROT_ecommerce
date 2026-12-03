import { Archivo } from 'next/font/google';

/**
 * The seller side’s typeface (headlines and text). Downloaded at build time and served from
 * our own domain. The width axis is for the landing hero only. Do not import it under /c: the customer page stays light.
 */
export const display = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo', display: 'swap' });
