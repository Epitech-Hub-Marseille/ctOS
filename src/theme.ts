import { createTheme, type MantineColorsTuple } from "@mantine/core";

/** Epitech brand blue (#013afb on my.epitech.eu) as shade 7, lighter shades for the dark scheme. */
const epitechBlue: MantineColorsTuple = [
  "#e8eeff", "#c9d6ff", "#a3b8ff", "#7b97ff", "#5a7cff",
  "#3d65ff", "#2a52f5", "#013afb", "#0230cc", "#02259e",
];

export const theme = createTheme({
  primaryColor: "epitechBlue",
  primaryShade: { light: 7, dark: 5 },
  colors: { epitechBlue },
  defaultRadius: "md", // 8px, same as my.epitech.eu
  fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  headings: { fontWeight: "700" },
});
