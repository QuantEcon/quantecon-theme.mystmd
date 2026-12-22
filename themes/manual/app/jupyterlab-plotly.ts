// An empty module in place of jupyterlab-plotly (vite.config.ts
// `resolve.alias`): the manual draws Plotly charts itself, with its own
// plotly.js (app/components/Output.tsx), and never hands one to the shared
// renderer, so nothing here is called. Without it the build would also carry
// jupyterlab-plotly's renderer and the Lumino widget code it imports, about
// 280 KB that nothing calls.
export {};
