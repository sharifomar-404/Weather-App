// ===== Show the saved language =====
let lang = localStorage.getItem("lang");

if (lang !== "en" && lang !== "ar") {
  lang = "en";
}

document.documentElement.lang = lang;
document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";

document.querySelectorAll(".legal > section").forEach((section) => {
  section.hidden = section.lang !== lang;
});