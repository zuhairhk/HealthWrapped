// Choices for the graph lines and habit squares
export interface Colour {
  id: ColourId;
  name: string;
  strong: string; // lines, and days done
  soft: string;   // days partly done
}

export type ColourId = 'black' | 'olive' | 'green' | 'teal' | 'blue' | 'purple' | 'pink' | 'red' | 'orange';

export const COLOURS: Colour[] = [
  { id: 'black',  name: 'Black',  strong: '#111111', soft: '#9A9A94' },
  { id: 'olive',  name: 'Olive',  strong: '#6E8010', soft: '#CDE14A' },
  { id: 'green',  name: 'Green',  strong: '#23804B', soft: '#93D3AC' },
  { id: 'teal',   name: 'Teal',   strong: '#117A86', soft: '#8CD0D7' },
  { id: 'blue',   name: 'Blue',   strong: '#2A66D9', soft: '#A3C3F7' },
  { id: 'purple', name: 'Purple', strong: '#7748C6', soft: '#C9B1F0' },
  { id: 'pink',   name: 'Pink',   strong: '#C2337C', soft: '#F2A9CC' },
  { id: 'red',    name: 'Red',    strong: '#C9322B', soft: '#F3ABA6' },
  { id: 'orange', name: 'Orange', strong: '#BF560B', soft: '#F6BE8F' },
];

export const colourFor = (id: ColourId): Colour => COLOURS.find(c => c.id === id) ?? COLOURS[0];
