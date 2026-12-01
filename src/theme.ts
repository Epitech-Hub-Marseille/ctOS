import { createTheme, type MantineColorsTuple } from "@mantine/core";

/** Epitech brand blue (#013afb on my.epitech.eu), lightened so it stays readable on a dark surface. */
const epitechBlue: MantineColorsTuple = [
  "#e8eeff", "#c9d6ff", "#a3b8ff", "#7b97ff", "#5a7cff",
  "#3d65ff", "#2a52f5", "#013afb", "#0230cc", "#02259e",
];

/** Cyan of the ctOS profiler tags in Watch Dogs. */
const ctosCyan: MantineColorsTuple = [
  "#e3f9ff", "#bdeeff", "#8fe2fb", "#5fd5f8", "#3acbf6",
  "#29c5f6", "#1eaee0", "#1590bd", "#0d7099", "#064f70",
];

export const theme = createTheme({
  primaryColor: "epitechBlue",
  primaryShade: 5,
  colors: { epitechBlue, ctosCyan },
  defaultRadius: "md", // 8px, same as my.epitech.eu
  fontFamily: "'Segoe UI', system-ui, -apple-system, Roboto, Helvetica, Arial, sans-serif",
  fontFamilyMonospace: "ui-monospace, 'Cascadia Mono', Menlo, Consolas, monospace",
  headings: { fontFamily: "'Segoe UI', system-ui, sans-serif", fontWeight: "600" },
});
