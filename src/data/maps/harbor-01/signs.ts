import type { MapSign } from '../../types';

/** Skyltar på fasader, stadsporten och kajmurarna. rotationY 0 = mot +Z. */
export const signs: readonly MapSign[] = [
  {
    id: 'sign-harbor-gate', text: 'HAMNFRONT 01', subtext: 'GRÅBOX · DEATHMATCH · HAMNEN',
    position: [0, 5.58, -18.55], rotationY: 0, width: 8.4, height: 0.72, tone: 'title',
  },
  {
    id: 'sign-hotel', text: 'KAJHOTELLET', subtext: 'RECEPTION · KAFÉ · UTSIKT',
    position: [-29.0, 3.22, -22.76], rotationY: 0, width: 6.4, height: 0.62, tone: 'title',
  },
  {
    id: 'sign-hotel-east', text: 'KAJHOTELLET', subtext: 'ENTRÉ · RECEPTION',
    position: [-19.76, 3.34, -30.6], rotationY: Math.PI / 2, width: 3.0, height: 0.5, tone: 'label',
  },
  {
    id: 'sign-workshop', text: 'VARVSVERKSTADEN', subtext: 'BÅTBYGGE · REPARATION · HAMN 02',
    position: [30.5, 3.35, -21.76], rotationY: 0, width: 7.4, height: 0.64, tone: 'title',
  },
  {
    id: 'sign-pavilion', text: 'STRANDPAVILJONGEN', subtext: 'KAFFE · GLASS · UTSIKT',
    position: [-30.6, 3.58, 22.76], rotationY: Math.PI, width: 5.6, height: 0.58, tone: 'title',
  },
  {
    id: 'sign-tower', text: 'LOTSUTKIKEN', subtext: 'HAMNKONTROLL · UTSIKT · 1954',
    position: [31.4, 3.3, 23.74], rotationY: Math.PI, width: 4.4, height: 0.54, tone: 'title',
  },
  {
    id: 'sign-north-quay', text: 'NORRA KAJEN', subtext: 'GRÅBOX · HAMNFRONT 01 · LASTZON',
    position: [-7.6, 4.25, -47.94], rotationY: 0, width: 6.6, height: 0.82, tone: 'stencil',
  },
  {
    id: 'sign-south-wall', text: 'GRÅBOX', subtext: 'HAMNFRONT 01 · SÖDRA TORGET',
    position: [7.2, 4.5, 47.94], rotationY: Math.PI, width: 9.2, height: 1.25, tone: 'title',
  },
  {
    id: 'sign-west-gate', text: 'VÄSTGATAN', subtext: 'MOT KAJEN OCH FYREN',
    position: [-47.94, 3.9, 13.0], rotationY: Math.PI / 2, width: 4.8, height: 0.7, tone: 'label',
  },
  {
    id: 'sign-east-gate', text: 'ÖSTGATAN', subtext: 'MOT SILORNA OCH VARVET',
    position: [47.94, 3.9, 15.0], rotationY: -Math.PI / 2, width: 4.8, height: 0.7, tone: 'label',
  },
];
