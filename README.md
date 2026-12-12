# Maharshi Pathak · Portfolio

Personal portfolio of Maharshi Pathak, simulation and mechanical engineer (Ingolstadt, Germany).
FEA, digital twins and validation across semiconductor, automotive and mechanical engineering.

**Live site:** https://maharshipathakcode.github.io/MaharshiPathak.github.io/

## Built with
- Hand-written HTML, CSS and vanilla JavaScript, no build step
- [GSAP](https://gsap.com/) 3 (ScrollTrigger, DrawSVG, ScrambleText), self-hosted in `assets/vendor/gsap`
- A live 2D finite-difference heat solver on canvas (`assets/js/heatfield.js`)
- Accessible command menu, Ctrl/⌘ + K (`assets/js/cmdk.js`)
- Respects `prefers-reduced-motion`

## Structure
```
index.html            home page
work/*.html           case studies
assets/css/           style.css → media.css → telemetry.css → lab.css (later files override)
assets/js/            page scripts
assets/img/projects/  web-optimised images (metadata stripped)
assets/vendor/gsap/   GSAP library files
```

Run locally: open `index.html` in a browser, or `python -m http.server` in this folder.

## Copyright
© 2026 Maharshi Pathak. All rights reserved.

The text, photographs, project images and case-study content in this repository may not be
reused, copied or republished without written permission. GSAP is © GreenSock and used under
its Standard "No Charge" license.
