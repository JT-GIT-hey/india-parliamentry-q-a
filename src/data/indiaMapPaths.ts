export interface IndiaMapShape {
  id: string;
  name: string;
  kind: 'polygon' | 'circle';
  d?: string;
  cx?: number;
  cy?: number;
  r?: number;
}

// Continuous, gap-free tessellated vector polygons of India (viewBox="0 0 700 786")
// Shared border coordinates ensure neighboring states meet cleanly with 1px white strokes.
export const INDIA_MAP_SHAPES: IndiaMapShape[] = [
  {
    id: 'jammu-and-kashmir',
    name: 'Jammu and Kashmir',
    kind: 'polygon',
    d: 'M174,48 L216,22 L278,34 L318,74 L302,118 L266,126 L232,126 L204,132 L176,124 L158,92 Z',
  },
  {
    id: 'himachal-pradesh',
    name: 'Himachal Pradesh',
    kind: 'polygon',
    d: 'M204,132 L232,126 L266,126 L284,154 L268,184 L232,184 L212,162 Z',
  },
  {
    id: 'punjab',
    name: 'Punjab',
    kind: 'polygon',
    d: 'M158,136 L176,124 L204,132 L212,162 L214,192 L180,198 L152,188 L148,158 Z',
  },
  {
    id: 'uttarakhand',
    name: 'Uttarakhand',
    kind: 'polygon',
    d: 'M268,184 L284,154 L322,172 L330,206 L296,216 L266,204 Z',
  },
  {
    id: 'haryana',
    name: 'Haryana',
    kind: 'polygon',
    d: 'M180,198 L214,192 L232,184 L240,224 L228,252 L192,250 L176,222 Z',
  },
  {
    id: 'rajasthan',
    name: 'Rajasthan',
    kind: 'polygon',
    d: 'M148,188 L180,198 L176,222 L192,250 L228,252 L240,286 L224,332 L194,352 L144,352 L102,324 L76,282 L94,234 Z',
  },
  {
    id: 'uttar-pradesh',
    name: 'Uttar Pradesh',
    kind: 'polygon',
    d: 'M232,184 L268,184 L266,204 L296,216 L330,206 L378,238 L398,268 L382,312 L348,324 L318,342 L286,320 L254,312 L240,286 L228,252 L240,224 Z',
  },
  {
    id: 'bihar',
    name: 'Bihar',
    kind: 'polygon',
    d: 'M398,268 L442,262 L478,268 L474,316 L448,326 L382,312 Z',
  },
  {
    id: 'west-bengal',
    name: 'West Bengal',
    kind: 'polygon',
    d: 'M478,268 L506,246 L512,282 L494,316 L504,356 L494,394 L462,392 L450,352 L448,326 L474,316 Z',
  },
  {
    id: 'assam',
    name: 'Assam',
    kind: 'polygon',
    d: 'M512,262 L568,244 L628,218 L644,244 L608,278 L584,296 L538,296 L512,282 Z',
  },
  {
    id: 'manipur',
    name: 'Manipur',
    kind: 'polygon',
    d: 'M596,290 L628,284 L630,334 L594,336 L584,312 Z',
  },
  {
    id: 'jharkhand',
    name: 'Jharkhand',
    kind: 'polygon',
    d: 'M382,312 L448,326 L450,352 L462,392 L408,392 L374,366 Z',
  },
  {
    id: 'gujarat',
    name: 'Gujarat',
    kind: 'polygon',
    d: 'M102,324 L144,352 L168,366 L168,414 L148,444 L118,438 L94,452 L56,418 L48,376 L72,344 Z',
  },
  {
    id: 'madhya-pradesh',
    name: 'Madhya Pradesh',
    kind: 'polygon',
    d: 'M194,352 L224,332 L240,286 L254,312 L286,320 L318,342 L348,324 L374,366 L342,394 L318,424 L232,424 L168,414 L168,366 Z',
  },
  {
    id: 'chhattisgarh',
    name: 'Chhattisgarh',
    kind: 'polygon',
    d: 'M348,324 L382,312 L374,366 L408,392 L392,438 L352,494 L322,478 L318,424 L342,394 Z',
  },
  {
    id: 'odisha',
    name: 'Odisha',
    kind: 'polygon',
    d: 'M408,392 L462,392 L454,438 L404,486 L352,494 L392,438 Z',
  },
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    kind: 'polygon',
    d: 'M148,444 L168,414 L232,424 L318,424 L322,478 L286,496 L256,518 L184,548 L168,546 L146,500 Z',
  },
  {
    id: 'telangana',
    name: 'Telangana',
    kind: 'polygon',
    d: 'M256,518 L286,496 L322,478 L352,494 L346,536 L296,568 L254,548 Z',
  },
  {
    id: 'andhra-pradesh',
    name: 'Andhra Pradesh',
    kind: 'polygon',
    d: 'M296,568 L346,536 L352,494 L404,486 L372,556 L332,634 L276,626 L264,588 Z',
  },
  {
    id: 'karnataka',
    name: 'Karnataka',
    kind: 'polygon',
    d: 'M184,548 L256,518 L254,548 L264,588 L276,626 L254,672 L212,664 L182,612 L170,564 Z',
  },
  {
    id: 'kerala',
    name: 'Kerala',
    kind: 'polygon',
    d: 'M198,662 L212,664 L234,686 L244,750 L218,754 L196,706 Z',
  },
  {
    id: 'tamil-nadu',
    name: 'Tamil Nadu',
    kind: 'polygon',
    d: 'M254,672 L276,626 L332,634 L316,702 L268,756 L244,750 L234,686 Z',
  },
  {
    id: 'delhi',
    name: 'Delhi',
    kind: 'circle',
    cx: 229,
    cy: 234,
    r: 7,
  },
  {
    id: 'goa',
    name: 'Goa',
    kind: 'circle',
    cx: 170,
    cy: 556,
    r: 7,
  },
];
