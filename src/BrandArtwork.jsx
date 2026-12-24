import React from 'react';
import sheet from './assets/matchlens-brand-sheet.jpg?inline';

// The user's original 1254 × 1254 sheet is preserved byte-for-byte.
// These viewBoxes present its four separate logo regions without retouching it.
export const BRAND_REGIONS={
 primary:[153,148,945,463],
 secondary:[52,876,480,112],
 submark:[590,842,269,170],
 favicon:[985,820,222,214],
};
export default function BrandArtwork({variant='submark',className='',label='MatchLens AI — Football Intelligence',decorative=false}){
 const [x,y,w,h]=BRAND_REGIONS[variant]||BRAND_REGIONS.submark;
 return <svg className={className} viewBox={`${x} ${y} ${w} ${h}`} role={decorative?undefined:'img'} aria-label={decorative?undefined:label} aria-hidden={decorative?'true':undefined} data-brand-variant={variant}>
   <image href={sheet} width="1254" height="1254"/>
 </svg>
}
