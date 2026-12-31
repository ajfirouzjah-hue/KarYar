/* ==========================================================================
   KarYar — ESLint flat config (فاز ۱)
   قوانین امنیتی الزامی طرح جامع: بدون eval / new Function / script-url.
   رندر قالب‌رشته‌ای (innerHTML) مطابق SECURITY-AUDIT-0.md به‌صورت هشدار ثبت شده
   و بازنویسی آن در فاز ۳ انجام می‌شود.
   ========================================================================== */
import globals from "globals";

export default [
  {
    ignores: [
      "dist/**",
      "releases/**",
      "node_modules/**",
      "packaging/**",
      "worker/**",
      "licensing/**"
    ]
  },
  {
    files: ["src/**/*.js", "scripts/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: { ...globals.browser, ...globals.node, K: "readonly" }
    },
    rules: {
      /* امنیت — خطاهای غیرقابل‌مذاکره (قانون ۴) */
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-script-url": "error",
      "no-return-assign": "error",
      "no-self-compare": "error",
      "no-cond-assign": "error",
      "no-dupe-keys": "error",
      "no-duplicate-case": "error",
      "no-unreachable": "error",
      "no-unsafe-negation": "error",
      "no-unsafe-finally": "error",
      "use-isnan": "error",
      /* فاز ۳: لاگ‌ها فقط از K.safeLog (redaction) عبور کنند */
      "no-console": ["warn", { allow: ["error"] }],

      /* رندر پویا — هشدار برای مهاجرت تدریجی فاز ۳ (R-01) */
      "no-restricted-syntax": [
        "warn",
        {
          selector: "MemberExpression[property.name='innerHTML']",
          message: "innerHTML پویا: اطمینان حاصل کنید داده با K.esc فرار شده است (R-01، فاز ۳)."
        },
        {
          selector: "MemberExpression[property.name='insertAdjacentHTML']",
          message: "insertAdjacentHTML: داده باید ثابت یا با K.esc باشد (R-03، فاز ۳)."
        }
      ]
    }
  },
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: { ...globals.node }
    },
    rules: {
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-script-url": "error",
      "no-return-assign": "error",
      "no-self-compare": "error",
      "no-cond-assign": "error",
      "no-dupe-keys": "error",
      "no-unreachable": "error",
      "use-isnan": "error"
    }
  }
];
