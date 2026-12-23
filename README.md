# InfoBIM web application (databim.tech)

This repository is the [InfoBIM](https://infobim.org) web application served at [databim.tech](https://databim.tech). It holds the dDock system descriptor and the `org.infobim` addon: IFC, DXF, and DWG viewers, project federation, and the Data Environment and Coordination panels. The application is built on [OntoBDC](https://github.com/EliasMPJunior/ontobdc-wip) by BrasiData (Elias Paixão, [EliasMPJunior](https://github.com/EliasMPJunior)).

The dock shell, the document explorer, and login are not in this checkout. `system.obdc` composes them from the related repositories listed below. In the interface a container is called a project. Addon texts are in English, Brazilian Portuguese (`pt-BR`), and Spanish (`es-ES`).

## What the addon shows

Panels register themselves with the shell. The ones in this repository are **Data Environment**, **Coordination**, IFC (`ifc:<path>`), DXF (`dxf:<path>`), and DWG (`dwg:<path>`). A status-bar prompt looks up a modelling term.

### Data Environment

Five groups, one open at a time. The panel stays disabled until a project is open. Models and drawings come from the project inspection (`model` and `drawing` sections).

- **Models** and **Drawings.** File trees. Double-click or Enter opens the file. The ⋯ menu has Open plus the file actions below.
- **Federated.** Elements from `infobim project --federated`, as a spatial tree: site, building, storey, space, then IFC class, then element. An **Information** row runs `ontobdc container --entity "IfcProject" --list` (rewritten to `infobim project --entity "IfcProject" --list`) and opens that entity. Elements with no place sit under **No location**. Elements of a storey with no space sit under **No space**.
- **Disciplines.** The same federated tree, organized into the 11 AECO disciplines named in `org.infobim/ddock/domain/model/discipline.ts` (the data-center taxonomy `taxonomy/discipline.ttl`): Architectural, Facade, Structural, MEP, Mechanical, Electrical, Plumbing, Lighting, Fire life safety, Masterplan, Civil.
- **Sheets.** One row per IFC class that already has federated elements; a double-click opens that class as a table (`infobim project --federated-entities --ifc-class <class>`, columns from `infobim project --federated-columns --ifc-class <class>`). The ⋯ menu **Create table** lists every class from `infobim project --federate-new --list`. The table’s add control runs `infobim project --federate-new --ifc-class <class>`.

On a federated element, ⋯ has **Center**, **Open**, **Details**, **Reveal**, **Hide**, and **Delete**. **Delete** runs `infobim project --delete-federated --guid <GlobalId>` after confirmation and does not change the source model. On a grouping row, ⋯ has **Open** (same as a double-click: merge, below), **Reveal**, and **Hide**.

### Merge of federated elements

Double-click a grouping row, or choose **Open**, and the addon runs:

```text
infobim project --merge-federated [--guid <GlobalId>] [--ifc-class <class>] [--direct]
```

- `--guid` is the spatial node (site, building, storey, or space). Without `--direct`, the file includes the elements under that place.
- `--ifc-class` keeps one class. Class rows are sent with `--direct`.
- `--direct` keeps only the elements for which that place is the last one. **No space** is `--guid <storey> --direct`. **No location** is `--direct` with no `--guid`. A class under **No location** is `--ifc-class <class> --direct`.

The command’s answer is a cached IFC. The addon opens it in an `ifc:` tab. While the source files are unchanged, the same file is reused.

### Coordination

**Merge** lists the project’s IFC models. Pick at least two. The ⋯ action **Merge N models** publishes `presentation.coordination.merge.requested` with those paths, in pick order. This repository has no listener that runs a command for that event.

**Verify** lists the IFC models and the `.ids` files. Pick at least one model and one IDS file. The ⋯ action **Verify N model(s) with M IDS** checks those models against the selected `.ids` requirement files and produces a validation report.

### IFC health check

On an `.ifc` file, in the explorer and in Data Environment, ⋯ **Check IFC health** runs:

```text
infobim ifc --health --ifc-model-path <file>
```

The assistant says the model passed, or lists up to five failed checks (label and the first detail line) and a count of the rest.

### Viewers

- **IFC.** `web-ifc` 0.0.78 and `three` 0.186.1. Click selects an element, double-click asks for its entity, the axis gizmo orients the camera. **Hide** drops the selected element until the file is reloaded. Pins are placed from Data Environment **Reveal** / **Hide**. Federated files (`.__infobim__/payload/federated/` and `.__infobim__/cache/`) also get the origin cube: rotate and move, then save with `infobim project --guid <GlobalId> --rotation '<3x3 row-major JSON>'` and `--by '<[x, y, z] JSON>'` (metres). A merged file is built again after a save. Drawing views stored as IFC annotations are drawn on the model; a DWG annotation is converted to DXF in the browser first.
- **DXF.** `dxf-viewer` 1.0.49. Pan, zoom, show or hide layers, switch between model space and sheets.
- **DWG.** The browser converts the file to DXF with `dwgdxf` 2.0.1 (WebAssembly, in a worker) and draws that. The file in the project is not replaced. Drawing commands that need a DXF receive the conversion with `--dxf <temporary path>` and the temporary file is deleted afterwards.

The star on a drawing layout federates that layout into a storey:

```text
infobim drawing --view <file> --federate-view <title> --storey <GlobalId> --layout <Model|sheet> --regions '<JSON>'
```

**Inspect** on a `.dxf` or `.dwg` runs `infobim drawing --view <file>` and lists the Drawing Views in the assistant.

### Federation and element editing

- **Federate** on an IFC element tab: `infobim project --federate --ifc-model-path <file> --guid <GlobalId>`.
- **Federate whole model** (Data Environment only, `.ifc`): `infobim project --entity IfcElement --list`, then `--federate` once per element of that file.
- **View the federated element** opens `.__infobim__/payload/federated/<GlobalId>.ifc`.
- Inspect: `infobim ifc --guid <GlobalId> --ifc-model-path <file> --inspect`.
- Save attributes: `infobim ifc --guid <GlobalId> --ifc-model-path <file> --update '<JSON>'`.
- Property sets: `--pset` to list, `--pset <set> --update '<JSON>'` to save.
- Class description, which fills the entity with the property sets and quantity sets of the class: `infobim ifc --ifc-class <class> --describe --schema <schema>`.
- Project units: `infobim ifc --guid <GlobalId> --ifc-model-path <dataset> --units` and the same command with `--units --update '<JSON>'`.
- Renaming the `IfcProject` also runs `infobim project --update 'title=<name>'`. A comma in the title cannot be passed: the command splits assignments on commas.
- Modelling lookup (`infobim context --entity <term> --describe`) answers with a facade, an IFC class definition, or a search over the ontologies.

### buildingSMART Data Dictionary

Element classes and properties are labelled from the buildingSMART Data Dictionary in pt-BR, en, and es, through `brasidatacenter`.

### Command names

`org.infobim/ddock/plugin/command/infobim.ts` rewrites shell commands before they run. `ontobdc …` runs as `infobim …`. `ontobdc container …` runs as `infobim project …`. A `--container <path>` equal to the working directory is dropped; any other path becomes the working directory, except with `--attach`, where it becomes `--project-path`. `system.obdc` then hands the command to the `brasibim` rewriter, which sends project commands to the server.

```text
ontobdc container --federated
→ infobim project --federated
```

## Requirements

Docker image `node:22-alpine`. The image installs Alpine `python3` (no version pin) and a venv at `/opt/wheel-build` with `build`, `setuptools`, `wheel`, and `hatchling>=1.27`, used to build wheels when local Python checkouts are mounted. Commands run in the browser (`system.obdc` → `override.runtime: browser`); the Pyodide manifest lives in the dDock shell, not in this repository.

Python packages requested by `system.obdc` (and copied by the production deploy):

| Package | Version |
| --- | --- |
| `brasidatacenter` | 0.23.0 |
| `ontobdc` | 0.30.0 |
| `infobim` | 0.20.0 |

`system.prod.obdc` still requests `brasidatacenter` 0.17.0. Docker and `.github/workflows/deploy-production.yml` use `system.obdc`, not that file. `system.obdc.lock` records an older install (`brasidatacenter` 0.16.1, `ontobdc` 0.27.1, `infobim` 0.15.2).

`org.infobim/package.json` (0.0.2) depends on `@fontsource/roboto` ^5.3.0, `dwgdxf` ^2.0.1, `dxf-viewer` ^1.0.49, `three` ^0.186.1, and `web-ifc` ^0.0.78. Dev dependency: `@types/three` ^0.186.0.

The descriptor’s server block points at a Brasibim instance on `http://localhost:8000` (`client_id` `me.infobim.app`; login, token, profile, account, and `containers` → `/cmd/infobim/project`).

## Run

`./up.sh` builds `docker/docker-compose.yml` and opens `http://localhost:${DDOCK_PORT:-5173}`. The container listens on 5172. The first start downloads the Python runtime before Vite accepts connections (the compose healthcheck allows 15 minutes).

```sh
./up.sh
DDOCK_PORT=5173 ./up.sh
./up.sh --sourced
```

`--sourced` adds `docker/docker-compose.sources.yml` and mounts local checkouts read-only at `/sources/brasidatacenter`, `/sources/ontobdc`, and `/sources/infobim` (defaults `../../brasidatacenter`, `../../ontobdc`, `../../infobim`, or `BRASIDATACENTER_SRC`, `ONTOBDC_SRC`, `INFOBIM_SRC`). All three directories must exist.

The image copies `src/` and runs `npm run dev` there. This repository does not contain `src/`. `system.obdc` sets `source.main.local` to `src` and `source.main.remote` to `../obdc-ddock`, and lists these packages:

- `./org.infobim` (this repository)
- `../addon/org.ontobdc.annotation`
- `../addon/org.ontobdc.productivity`
- `../addon/brasibim`

Those checkouts have to be in place before `./up.sh`. The compose file bind-mounts `../src` over `/app`.

## Layout

```text
databim.tech/
├── org.infobim/                 addon @addon/org.infobim
│   ├── package.json
│   ├── system.obdc              scope: addon
│   ├── ontology/presentation/   dDock panels, menus and groups of this addon
│   └── ddock/
│       ├── adapter/             viewers, federation trees, discipline tree
│       ├── asset/config.yaml    name InfoBIM, project wording, logo
│       ├── domain/              discipline, federated element, events
│       └── plugin/              panels, listeners, command rewriter, i18n
├── docker/                      Dockerfile (Node 22), compose, sourced mounts
├── system.obdc                  application descriptor (pins above)
├── system.prod.obdc             same descriptor; brasidatacenter 0.17.0
├── system.obdc.lock             last recorded install, older than system.obdc
├── up.sh                        docker compose up; optional --sourced
└── .github/workflows/deploy-production.yml
```

A published GitHub release copies `system.obdc`, `org.infobim/`, the Docker files (as `extra/`), `up.sh`, this README, and `.gitignore` onto `InfoBIM-Community/databim.tech` branch `master`. The shell sources are not part of that copy.

## Related repositories

- [infobim-wip](https://github.com/EliasMPJunior/infobim-wip) — `infobim` CLI and engine (PyPI), the commands this addon runs.
- [ontobdc-wip](https://github.com/EliasMPJunior/ontobdc-wip) — OntoBDC engine (`ontobdc` on PyPI).
- [ontobdc-ddock](https://github.com/EliasMPJunior/ontobdc-ddock) — dDock shell (explorer, viewers for other formats, terminal, login).
- [ontobdc-addon](https://github.com/EliasMPJunior/ontobdc-addon) — annotation, productivity, and brasibim addons composed by `system.obdc`.
- [brasibim](https://github.com/EliasMPJunior/brasibim) — Django server the descriptor logs in to.
- [databim.tech](https://github.com/EliasMPJunior/databim.tech) — this repository.

## License

[Apache License 2.0](LICENSE).
