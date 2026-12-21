// plotly.js's prebuilt bundle, which app/components/Output.tsx loads to draw
// a chart. The build carries one copy: the shared renderer's Plotly renderer,
// which would load another, takes an empty module (vite.config.ts). Typed
// here by hand: plotly.js declares no module for its dist bundle.
declare module 'plotly.js/dist/plotly' {
  const Plotly: unknown;
  export default Plotly;
}
