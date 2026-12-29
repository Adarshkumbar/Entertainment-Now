module.exports = {
  env: { browser: true, es2020: true },
  extends: [
    "eslint:recommended",
    "plugin:react/recommended",
    "plugin:react/jsx-runtime",
    "plugin:react-hooks/recommended",
  ],
  parserOptions: { ecmaVersion: "latest", sourceType: "module" },
  settings: { react: { version: "18.2" } },
  plugins: ["react-refresh"],
  rules: {
    // This project does not use PropTypes.
    "react/prop-types": "off",
    // Allow apostrophes/emoji in JSX copy.
    "react/no-unescaped-entities": "off",
    // Context/state modules intentionally export non-components.
    "react-refresh/only-export-components": "off",
    // React 18's automatic JSX runtime makes `import React` optional.
    "no-unused-vars": [
      "error",
      { varsIgnorePattern: "^React$", argsIgnorePattern: "^_" },
    ],
  },
  overrides: [
    {
      files: ["**/*.ts", "**/*.tsx"],
      parser: "@typescript-eslint/parser",
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
      plugins: ["@typescript-eslint"],
      extends: ["plugin:@typescript-eslint/recommended"],
      rules: {
        "no-unused-vars": "off",
        "@typescript-eslint/no-unused-vars": [
          "error",
          { varsIgnorePattern: "^React$", argsIgnorePattern: "^_" },
        ],
      },
    },
  ],
};
