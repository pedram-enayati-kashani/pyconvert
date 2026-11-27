
import React from "react";
import { createRoot } from "react-dom/client";
import ImageConverter from "./components/ImageConverter.jsx";


// The converter is mounted only inside the dedicated React root.
// The rest of the page (Django header, footer, ads and SEO content) stays server-rendered.
const rootElement = document.getElementById("image-converter-root");
if (rootElement) {
    console.log('ok');
  const endpoint =
    rootElement.dataset.convertUrl ||
    rootElement.dataset.uploadUrl ||
    "/api/tools/image-converter/";

  createRoot(rootElement).render(
    <React.StrictMode>
      <ImageConverter endpoint={endpoint} />
    </React.StrictMode>
  );
}