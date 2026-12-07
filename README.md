# The Inventor's library

Every machine from [Luca, the Inventor](https://luca-js.soederpop.com/stories/inventor/) that passed its proof: 51 machines, 306 parts.

Browse it at **https://soederpop.github.io/inventor-library/**.

Each machine page has the 3D player from the inventions page: Simulate plays the recorded assembly and every physics-sim scenario Godot recorded, Assemble plays the motion proof, and Use it lets you work the machine by hand (locks, chests, gearboxes, adders). It lists the checks the machine passed and links every part as:

- a shop drawing (JPG preview and PDF)
- a 3D model (GLB)
- a print file (3MF, opens in any slicer)
- a CAD file (STEP, opens in any CAD program)

The files are in `parts/<part>/`. A part used by several machines is stored once.

The machines and parts were designed, drawn and proven by an AI assistant built on [Luca](https://github.com/soederpop/luca). This site is generated from that work; edit the generator, not the pages.
