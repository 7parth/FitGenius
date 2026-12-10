# Landing page QA
The production build passed. The landing Playwright suite passed 10 tests in 11.3 seconds using Chromium and mobile Chrome emulation. The viewport matrix used widths of 390, 820 and 1440 pixels. Tests covered seven sections, keyboard entry, reduced motion, hash refresh, pose switching, macro target input, scripted conversations, the ecosystem dashboard, registration, protected dashboard routing and signed-in navigation. The viewport journeys reported no uncaught page errors or horizontal overflow.

The atlas test observed zero model requests before interaction, delayed transfer by 600 ms, selected a loaded muscle, disabled WebGL and returned to the static diagram. The existing model occupies approximately 3.1 MB on disk. No new runtime dependencies or model downloads were added to the repository. Vite still flags the large optional anatomy chunk. Physical devices, Safari and frame-rate profiling were outside this test run.

QA fixes included using the shared skip link, restoring the URL fragment after the route mounts, and making the static anatomy view reachable after WebGL failure.

## Continuous 3D story
The public page now loads the licensed model automatically for the scroll-driven particle scene. Reduced-motion visitors see a static contour and can still open the detailed atlas explicitly. The updated production browser suite passed 12 checks in 11.9 seconds, including scroll-only chapter changes, reverse scrolling, visible canvas output and distinct rendered frames on desktop and mobile Chromium.
