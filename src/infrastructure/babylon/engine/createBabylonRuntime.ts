import { CameraEditor } from '../../../application/commands/cameraEditor';
import { createEditingNavigation } from '../interaction/createEditingNavigation';
import { createCameraGizmos } from '../interaction/createCameraGizmos';
import { attachEditingControls } from '../ui/attachEditingControls';
import type { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { attachObserverKeyboard } from '../interaction/attachObserverKeyboard';
import { CameraRegistry } from '../../../domain/cameras/cameraRegistry';
import { createCameraPresets } from '../../../domain/cameras/cameraPresets';
import { createCaptureCameras } from '../cameras/createCaptureCameras';
import { attachCameraControls } from '../interaction/attachCameraControls';
import { Engine } from '@babylonjs/core/Engines/engine';
import type { ConcertRuntime } from '../../../application/ports/concertRuntime';
import type { StageAsset } from '../../../../packages/stage-kit/src/stageAsset';
import { combineConcertSource } from '../../../domain/concert/concertSource';
import { createDecorVR } from '../xr/createDecorVR';
import { watchSceneReadiness } from './watchSceneReadiness';
import { createRoutingRenderer } from '../rendering/createRoutingRenderer';
import { RoutingDirector } from '../../../application/commands/routingDirector';
import { DirectorPanel } from '../../../application/commands/directorPanel';
import { createDirectorPanel } from '../ui/createDirectorPanel';
import { panelReadout } from '../ui/panelReadout';
import { attachPanelPicking } from '../interaction/attachPanelPicking';
import { attachPanelOverlay } from '../interaction/attachPanelOverlay';
import { attachHelpDismiss } from '../../browser/attachHelpDismiss';
import { resetObserver } from '../cameras/createObserver';
import { attachFeedQuality } from '../ui/attachFeedQuality';
import { audienceDefaults } from '../../../domain/concert/audienceLayout';
import type { AudienceOptions } from '../../../domain/concert/audienceLayout';
import { attachConcertShow } from './attachConcertShow';
import { createConcertScene } from './createObservationScene';
import { PreviewController } from '../../../application/commands/previewController';
import { createPreviewMonitor } from '../ui/createPreviewMonitor';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { ProjectionController } from '../../../application/commands/projectionController';
import { generalFraming, projectionPose } from '../../../domain/projection/projectionFraming';
import { createConcertTravelObstacles } from '../../../domain/concert/travelObstacles';
import { createGeneralView } from '../rendering/createGeneralView';
import { createProjectionPreview } from '../ui/createProjectionPreview';
import { createProjectionClock } from '../../browser/projection/createProjectionClock';
import { attachProjectionControls } from '../interaction/attachProjectionControls';
import { attachProjectionButtons } from '../../browser/projection/attachProjectionButtons';
import { attachProjectionRecorder } from '../../browser/projection/attachProjectionRecorder';
import { attachFramingSliders } from '../../browser/projection/attachFramingSliders';
import { createProjectionRecorder } from '../../browser/projection/createProjectionRecorder';
import { projectionActive } from '../../../application/presentation/projectionMenuModel';
import { sameSource } from '../../../domain/projection/projectionSource';
import { createCameraPreview } from '../ui/createCameraPreview';
import { attachCameraPreview } from '../../browser/preview/attachCameraPreview';
import { attachSceneContextMenu } from '../interaction/attachSceneContextMenu';
import { attachAddedScreens } from './attachAddedScreens';
import { attachDecorScreens } from './attachDecorScreens';
import { CameraCatalog } from '../../../application/commands/cameraCatalog';
import { attachTransitionGallery } from '../../browser/transitions/attachTransitionGallery';
import { createCameraShots } from '../rendering/createCameraShots';
import type { CameraId } from '../../../domain/cameras/cameraDefinition';
import { createDisplayPort } from '../../browser/projection/createDisplayPort';
import { createWindowDestination } from '../../browser/projection/createWindowDestination';
import { CameraRecorder } from '../../../application/commands/cameraRecorder';
import { attachMovementList, createMovementStorage } from '../../browser/movements/attachMovementList';
import { movementPreviewViews } from '../../../domain/cameras/cameraMovement';
import { ProjectionOutputs } from '../../../application/commands/projectionOutputs';
import { showsGeneralImage } from '../../../application/presentation/projectionPanelModel';
import { createReceiverMode } from '../../network/projection/createReceiverMode';
import { attachReceiverPairing } from '../../browser/projection/attachReceiverPairing';
import type { GeneralAllocations, PresentationStats } from '../rendering/createGeneralView';
import type { CaptureStats, EncodingStats } from '../../network/projection/createPeerSender';
import type { ProjectionMeasures } from '../../../domain/rendering/projectionMeasures';
import { validateProjectionCounters } from '../../../domain/rendering/projectionBudget';
import type { ProjectionCounters, ProjectionProfile } from '../../../domain/rendering/projectionBudget';

/** Projection measures for the acceptance tests and T25 (T24); read-only, never used to lower quality. */
export interface ProjectionDiagnostics {
  measures(): ProjectionMeasuresReport;
  /** WebRTC encoder statistics of the receiver link, or null without link. */
  encoding(): Promise<EncodingStats | null>;
}
export interface ProjectionMeasuresReport extends ProjectionMeasures {
  readonly profile: ProjectionProfile;
  readonly counters: ProjectionCounters;
  readonly presentation: PresentationStats;
  readonly allocations: GeneralAllocations;
  readonly capture: CaptureStats | null;
}

/** Receiver mode (T23): address of the local service started by `npm run receiver`. */
export interface RuntimeOptions {
  readonly concert?:StageAsset;
  readonly receiverService?: string;
  /** Side boards of the régie (off-air monitor, public image); absent from the application since 30 November 2026. */
  readonly sideBoards?: boolean;
  /** Test and measurement hook: receives the projection diagnostics once the runtime is assembled. */
  readonly onDiagnostics?: (diagnostics: ProjectionDiagnostics) => void;
}

export function createBabylonRuntime(canvas: HTMLCanvasElement, audience?: AudienceOptions, options: RuntimeOptions = {}): ConcertRuntime {
  const engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: false });
  try {
    if (engine.webGLVersion < 2) throw new Error('WebGL2 est requis.');
    const sideBoards = options.sideBoards ?? false;
    // Without side boards the panel is shown over the view: the crowd also fills its former place.
    const concert = createConcertScene(engine, { ...(audience ?? audienceDefaults), panelReserved: sideBoards },options.concert);
    const { scene, screens } = concert;
    const show = attachConcertShow(concert, () => !canvas.ownerDocument.hidden);
    const registry = new CameraRegistry(createCameraPresets());
    const cameras = createCaptureCameras(scene, registry);
    const renderer = createRoutingRenderer(scene, screens, cameras);
    const panel = createDirectorPanel(scene);
    const monitor = createPreviewMonitor(scene, panel.root, undefined, undefined, renderer.referenceTexture, renderer.createTravelComposition);
    const driver = renderer.createTransitionDriver(canvas.ownerDocument);
    // General projection: terminal pass, outside C1…C9 and the routes.
    const general = generalFraming();
    const generalView = createGeneralView(scene, projectionPose(general));
    const projectionPreview = createProjectionPreview(scene, panel.root);
    const travelObstacles = [...(concert.source?concert.obstacles:createConcertTravelObstacles(undefined, undefined, sideBoards))];
    if (!sideBoards) { monitor.root.setEnabled(false); projectionPreview.root.setEnabled(false); }
    const host = (canvas.ownerDocument.defaultView ?? globalThis) as unknown as Window;
    // Application layout (no side boards): the panel is a movable window over the view, opened from the header.
    const handles: { current?: ReturnType<typeof createCameraGizmos> } = {};
    const detachPanelOverlay = sideBoards ? () => undefined : attachPanelOverlay(canvas, scene.activeCamera!, panel.root, () => host.localStorage, (x, y) => !!handles.current?.isOver(x, y, false));
    const projectionClock = createProjectionClock(host);
    // External screen (Window Management) and a manually movable local window; both are clean output windows.
    const display = createDisplayPort(host);
    // Phone or other computer: offered when the browser can send video; the local service is contacted only on PROJETER.
    const receiver = createReceiverMode(host, generalView, projectionClock, options.receiverService);
    const destinations = [createWindowDestination('external-screen', host, generalView, display), createWindowDestination('local-window', host, generalView), ...(receiver ? [receiver.destination] : [])];
    // A projected camera (C1 excepted) is followed at every frame by the general camera.
    const projection = new ProjectionController<BaseTexture>({ view: generalView, destinations, clock: projectionClock, obstacles: travelObstacles, general, cameras: registry });
    const outputs = new ProjectionOutputs(display, projection, !!receiver);
    void outputs.refresh();
    const detachScreens = display.onScreensChange(() => { void outputs.refresh(); });
    // Motion integrates real elapsed time once per rendered frame; the concert pause does not stop framing.
    const projectionTick = scene.onBeforeRenderObservable.add(() => { projection.tick(projectionClock.now()); recorder.tick(projectionClock.now()); });
    // T24: a lost GPU context or a hidden régie tab pauses the general image itself; the projection
    // resumes only after a valid new image, without catching up nor pairing again.
    const document = canvas.ownerDocument;
    const contextLost = engine.onContextLostObservable.add(() => projection.pauseSource('gpu'));
    const contextRestored = engine.onContextRestoredObservable.add(() => { void projection.resumeSource('gpu'); });
    const visibility = () => { if (document.hidden) projection.pauseSource('hidden'); else void projection.resumeSource('hidden'); };
    document.addEventListener('visibilitychange', visibility);
    if (document.hidden) projection.pauseSource('hidden');
    options.onDiagnostics?.({
      measures() {
        const capture = receiver?.peers.stats() ?? null;
        const counters = { ...generalView.counters(), ...(capture ? { captures: capture.links, tracks: capture.tracks, encoders: capture.encoders } : {}) };
        validateProjectionCounters(counters);
        return Object.freeze({ ...projection.measurements(), profile: projection.snapshot().profile, counters, presentation: generalView.presentationStats(), allocations: generalView.allocations(), capture });
      },
      encoding: () => receiver?.peers.encoding() ?? Promise.resolve(null),
    });
    const showProjection = () => { projectionPreview.show(showsGeneralImage(projection.snapshot()) ? generalView.texture() : null); };
    const detachProjection = projection.subscribe(showProjection);
    const detachGeneralView = generalView.subscribe(showProjection);
    const preview: PreviewController<BaseTexture> = new PreviewController(registry, renderer, monitor, driver, () => {
      const state = director.snapshot();
      return { routes: state.routes, targets: state.targets, settings: director.transitionSettings(), blocked: state.pending !== null || !!state.qualityPending };
    }, () => editor.snapshot().dragging, travelObstacles);
    const director: RoutingDirector = new RoutingDirector(registry, renderer, driver, () => editor.snapshot().dragging, preview, travelObstacles);
    const detachQuality = attachFeedQuality(canvas.ownerDocument, (quality) => director.changeQuality(() => renderer.setQuality(quality)), director);
    const playback: { recorder?: CameraRecorder } = {};
    const editor: CameraEditor = new CameraEditor(registry, createEditingNavigation(scene.activeCamera as ArcRotateCamera, canvas), (id) => director.isCameraLocked(id) || !!playback.recorder?.isPlaying(id));
    const recorder: CameraRecorder = new CameraRecorder({ cameras: registry, editor, storage: createMovementStorage(host), now: () => projectionClock.now(), isLocked: (id) => director.isCameraLocked(id), broadcast: () => director.broadcast() });
    playback.recorder = recorder;
    let playingCamera: number | null = null;
    const detachRecorderLock = recorder.subscribe(() => {
      const playing = recorder.snapshot().playing?.camera ?? null;
      if (playing !== playingCamera) { playingCamera = playing; editor.refreshAvailability(); }
    });
    const detachEditingLock = director.subscribe(() => editor.refreshAvailability());
    const detachPreviewLock = preview.subscribe(() => editor.refreshAvailability());
    const initialization = director.initialize();
    void initialization.catch(() => undefined);
    const goHome = () => { canvas.blur(); resetObserver(scene.activeCamera as ArcRotateCamera); canvas.focus({ preventScroll: true }); };
    // The gallery needs the panel commands and follows every panel render.
    const gallery: { current?: ReturnType<typeof attachTransitionGallery> } = {};
    // Gallery stills: A = source of the reference screen (first target), B = selected camera. One capture per
    // change of that pair while the gallery is open; nothing is rendered for it otherwise.
    const shots = createCameraShots(scene, (id) => cameras.rigs.get(id as CameraId)?.camera);
    let shotKey = '', shotRequest = 0, shotsDisposed = false;
    const updateShots = (open: boolean) => {
      if (!open) { shotKey = ''; return; }
      const selected = registry.snapshot().selectedId, state = director.snapshot(), reference = state.targets[0] ?? 1, source = state.routes[reference];
      const key = `${selected}:${source}`;
      if (key === shotKey) return;
      shotKey = key;
      const request = ++shotRequest;
      const still = (id: number | null) => id === null ? Promise.resolve(null) : shots.capture(id).catch(() => null);
      void Promise.all([still(source), still(selected)]).then(([a, b]) => {
        if (request !== shotRequest || shotsDisposed) return;
        gallery.current?.setShots({ a: { label: source === null ? 'Sans signal' : `C${source}`, url: a }, b: { label: `C${selected}`, url: b } });
      });
    };
    const panelCommands = new DirectorPanel(registry, director, editor, { render: (model) => { panel.render(model); monitor.setStatus(model.previewLabel); projectionPreview.setStatus(model.projectionLabel); panelReadout(canvas.ownerDocument, model); gallery.current?.refresh(); updateShots(model.transitionPage); } }, goHome, show.clock, preview, projection, outputs, receiver?.destination, sideBoards);
    const detachPanelPicking = attachPanelPicking(canvas, scene.activeCamera!, panel, panelCommands, (x, y) => !!handles.current?.isOver(x, y, false));
    const detachProjectionControls = attachProjectionControls(canvas, scene.activeCamera!, projectionPreview.surface, projection);
    const detachProjectionButtons = attachProjectionButtons(canvas.ownerDocument, projection, outputs, projection);
    // Video of the projected image, saved on the computer and replayable (same frames as the public window).
    const projectionRecorder = createProjectionRecorder({ document: canvas.ownerDocument, view: generalView, framesPerSecond: () => projection.snapshot().profile.framesPerSecond });
    const detachProjectionRecorder = attachProjectionRecorder(canvas.ownerDocument, projectionRecorder, projection, () => host.localStorage);
    // ORBITE and HAUTEUR sliders of the projection circle, shown while projecting (off the 3D panel).
    const detachFramingSliders = attachFramingSliders(canvas.ownerDocument, projection, () => host.localStorage);
    // Added cameras C10…C18: never removed while on air, in a passage or test, recorded, played or being dragged.
    const catalog = new CameraCatalog({
      cameras: registry,
      screensShowing: (id) => Object.entries(director.snapshot().routes).filter(([, source]) => source === id).map(([screen]) => Number(screen)).sort(),
      busy: (id) => {
        if (director.snapshot().pending !== null) return 'Diffusion en préparation.';
        const shown = projection.snapshot();
        if (shown.source.kind === 'camera' && shown.source.id === id && projectionActive(shown.session)) return `C${id} est projetée.`;
        if (director.isCameraLocked(id)) return `C${id} est en passage.`;
        if (recorder.isPlaying(id)) return `C${id} joue un mouvement.`;
        const take = recorder.snapshot();
        if (take.recording === id || take.prompt === id) return `C${id} est en enregistrement.`;
        if (editor.snapshot().dragging && registry.snapshot().selectedId === id) return `C${id} est en déplacement.`;
        return null;
      },
      onRemoved: (id) => panelCommands.forgetCamera(id),
    });
    // Right click in the scene: project a camera (C1 excepted), add a camera here, remove a camera (after panel
    // picking, which consumes its own clicks). The general camera takes the projected camera's pose (same single pass).
    const detachProjectionMenu = attachSceneContextMenu(canvas, scene.activeCamera!, projection, outputs, catalog, (message, error) => panelCommands.announce(message, error));
    gallery.current = attachTransitionGallery(canvas.ownerDocument, panelCommands);
    // Screens added by other code (16 December 2026): any mesh marked as a video surface is detected and wired
    // for broadcast, effects, sequences, projection and the panel; it first shows the image of screen 1.
    const addedScreens = attachAddedScreens({ scene, builtIn: screens.screens.map((screen) => screen.surface), renderer, director, announce: (message, error) => panelCommands.announce(message, error) });
    // Decor screens (17 December 2026): each video screen of a loaded decor is its own screen on the panel.
    const decorScreens = attachDecorScreens({ builtIn: screens.screens, channels: () => concert.video.channels(), hasDecor: () => !!concert.source, renderer, director, addedScreens });
    decorScreens.sync();
    const detachReceiverPairing = receiver ? attachReceiverPairing(canvas.ownerDocument, receiver.destination) : () => undefined;
    const showHelp = () => { void panelCommands.activate('help'); };
    const helpButton = canvas.ownerDocument.getElementById('show-help');
    helpButton?.addEventListener('click', showHelp);
    // Open help: one click anywhere outside its text closes it.
    const detachHelpDismiss = attachHelpDismiss(canvas.ownerDocument, () => panelCommands.model().helpVisible, showHelp);
    // Gallery of recorded movements: flip-book stills replayed on a temporary camera, the capture cameras never move.
    const detachMovements = attachMovementList(canvas.ownerDocument, recorder, (movement) => {
      const camera = registry.camera(movement.camera);
      return shots.captureViews(movementPreviewViews(movement), camera ? { near: camera.near, far: camera.far } : undefined);
    });
    const gizmos = createCameraGizmos(scene, cameras, registry, editor);
    handles.current = gizmos;
    const detachEditingControls = attachEditingControls(canvas, editor);
    const detachCameraControls = attachCameraControls(canvas, registry, scene.activeCamera as ArcRotateCamera, editor, (x, y) => gizmos.isOver(x, y));
    scene.activeCamera?.attachControl(canvas, false);
    // Camera preview (16 December 2026): any camera, on air or not, with Blender-like navigation through its view.
    const cameraPreview = createCameraPreview(scene, scene.activeCamera!, (id) => cameras.rigs.get(id as CameraId)?.camera);
    const detachCameraPreview = attachCameraPreview(canvas.ownerDocument, {
      surface: cameraPreview, editor,
      state: () => {
        const state = registry.snapshot(), shown = projection.snapshot(), editing = editor.snapshot();
        const send = panelCommands.model().buttons.find((button) => button.id === 'broadcast');
        return { cameraId: state.selectedId, cameraIds: state.cameras.map((camera) => camera.id), routes: director.snapshot().routes, projection: { session: shown.session, source: shown.source },
          broadcast: { enabled: !!send?.enabled, reason: send?.reason ?? '' }, locked: !!editing.locked, error: editing.error };
      },
      subscribe: [(listener) => registry.subscribe(listener), (listener) => director.subscribe(listener), (listener) => projection.subscribe(listener), (listener) => editor.subscribe(listener)],
      select: (id) => registry.select(id),
      broadcast: () => panelCommands.activate('broadcast'),
      // Same as « Projeter Cn » of the right-click menu: the source, then the projection if none is in progress.
      project: (item) => {
        const state = projection.snapshot();
        if (!item.target || (!sameSource(item.target, state.source) && !projection.setSource(item.target).ok)) return;
        if (!projectionActive(state.session)) void outputs.toggle();
      },
      storage: () => host.localStorage,
    });
    const detachKeyboard = attachObserverKeyboard(scene.activeCamera as ArcRotateCamera, canvas, () => !editor.snapshot().dragging);
    const readiness = watchSceneReadiness(scene);
    let immersive=false,concertEditing=false;
    const concertListeners=new Set<()=>void>();
    const hiddenHelpers=new Map<import('@babylonjs/core/Meshes/abstractMesh').AbstractMesh,boolean>();
    let panelEnabled=false;
    const vr=createDecorVR(scene,concert.observer,canvas,readiness.ready,active=>{
      immersive=active;
      if(active){
        panelEnabled=panel.root.isEnabled(false);panel.root.setEnabled(false);
        for(const mesh of scene.meshes)if(mesh.metadata?.category==='camera-helper'){
          hiddenHelpers.set(mesh,mesh.isVisible);mesh.isVisible=false;
        }
      }else{
        panel.root.setEnabled(panelEnabled);
        for(const [mesh,visible] of hiddenHelpers)if(!mesh.isDisposed())mesh.isVisible=visible;
        hiddenHelpers.clear();
      }
    },{title:'CONCERT · RÉGIE',returnLabel:'Retour à la régie'});
    vr.syncNavigation(concert.roots);
    const render = () => {if(!concertEditing)scene.render();};
    let disposed = false;
    let started = false;
    return {
      vr:vr.session,
      currentConcert:()=>concert.source?structuredClone(concert.source):undefined,
      concertRouting:()=>director.snapshot().routes,
      subscribeConcert(listener){concertListeners.add(listener);const detach=director.subscribe(listener);return()=>{concertListeners.delete(listener);detach();};},
      setConcert(value){
        if(disposed||immersive)throw new Error('Quittez la VR avant de modifier le décor.');
        if(director.snapshot().pending!==null)throw new Error('Attendez la fin de la transition.');
        const next=combineConcertSource(concert.source,value,()=>crypto.randomUUID());
        concert.replaceSource(next);
        decorScreens.sync();
        travelObstacles.splice(0,travelObstacles.length,...concert.obstacles);
        vr.syncNavigation(concert.roots);
        concertListeners.forEach(listener=>listener());
        return structuredClone(next);
      },
      setConcertEditing(active){
        if(active&&(immersive||director.snapshot().pending!==null||projectionActive(projection.snapshot().session)))throw new Error('Terminez la transition ou la projection et quittez la VR avant de modifier le décor.');
        concertEditing=active;
      },
      start() {
        if (disposed || started) return;
        started = true;
        engine.runRenderLoop(render);
      },
      whenReady: () => Promise.all([readiness.ready, initialization.catch(() => undefined)]).then(() => undefined),
      resize(pixelRatio) {
        if (disposed) return;
        engine.setHardwareScalingLevel(1 / pixelRatio);
        engine.resize();
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        concertListeners.clear();
        readiness.dispose();
        vr.session.dispose();
        engine.stopRenderLoop(render);
        helpButton?.removeEventListener('click', showHelp); detachHelpDismiss();
        detachPanelPicking(); detachPanelOverlay();
        detachProjectionControls();
        detachProjectionButtons();
        detachProjectionRecorder();
        detachFramingSliders();
        projectionRecorder.dispose();
        detachProjectionMenu();
        addedScreens.dispose();
        detachCameraPreview(); cameraPreview.dispose();
        shotsDisposed = true;
        gallery.current?.dispose();
        detachReceiverPairing();
        detachScreens();
        document.removeEventListener('visibilitychange', visibility);
        engine.onContextLostObservable.remove(contextLost);
        engine.onContextRestoredObservable.remove(contextRestored);
        scene.onBeforeRenderObservable.remove(projectionTick);
        panelCommands.dispose();
        detachEditingLock();
        detachPreviewLock();
        preview.dispose();
        detachProjection();
        detachGeneralView();
        projection.dispose();
        generalView.dispose();
        projectionPreview.dispose();
        monitor.dispose();
        panel.dispose();
        detachEditingControls();
        gizmos.dispose();
        detachMovements();
        detachRecorderLock();
        recorder.dispose();
        editor.dispose();
        detachCameraControls();
        detachKeyboard();
        detachQuality();
        director.dispose();
        show.dispose();
        cameras.dispose();
        concert.dispose();
        scene.activeCamera?.detachControl();
        scene.dispose();
        engine.dispose();
      },
    };
  } catch (error) {
    engine.dispose();
    throw error;
  }
}
