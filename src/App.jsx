import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Battery,
  Check,
  CheckCircle2,
  ChevronRight,
  Compass,
  Droplets,
  HeartPulse,
  LocateFixed,
  MapPin,
  Menu,
  Radio,
  Shield,
  Siren,
  Sun,
  Thermometer,
  Wind,
  X,
} from 'lucide-react'

const initialTasks = [
  { id: 'water', title: 'Contrôle des réserves d’eau', time: '06:30 · Camp', done: true },
  { id: 'health', title: 'Bilan physiologique', time: '07:00 · Protocole santé', done: true },
  { id: 'solar', title: 'Inspection des panneaux solaires', time: '09:30 · Zone nord', done: false },
  { id: 'radio', title: 'Test radio et balise de détresse', time: 'Avant chaque sortie', done: false },
]

const initialEquipment = [
  { id: 'radio', icon: Radio, name: 'Radio satellite', detail: 'Batterie 92%', ready: true },
  { id: 'beacon', icon: Shield, name: 'Balise de détresse', detail: 'Autonomie 4 jours', ready: true },
  { id: 'water', icon: Droplets, name: 'Réserve d’eau', detail: '12 L / 16 L', ready: false },
  { id: 'battery', icon: Battery, name: 'Batteries de secours', detail: '3 unités', ready: true },
]

const tabs = [
  { id: 'cockpit', label: 'Cockpit', icon: Compass },
  { id: 'tasks', label: 'Check-list', icon: CheckCircle2 },
  { id: 'equipment', label: 'Équipement', icon: Shield },
  { id: 'health', label: 'Vigilance', icon: HeartPulse },
]

function readSavedTasks() {
  try {
    const saved = localStorage.getItem('namib-tasks')
    if (!saved) return initialTasks
    const parsed = JSON.parse(saved)
    if (!Array.isArray(parsed) || !parsed.every((task) => typeof task.done === 'boolean')) {
      return initialTasks
    }
    return parsed
  } catch {
    return initialTasks
  }
}

function App() {
  const [activeTab, setActiveTab] = useState('cockpit')
  const [tasks, setTasks] = useState(readSavedTasks)
  const [equipment, setEquipment] = useState(initialEquipment)
  const [location, setLocation] = useState('24°27′ S, 15°20′ E')
  const [locationIsActual, setLocationIsActual] = useState(false)
  const [locationMessage, setLocationMessage] = useState('')
  const [emergencyOpen, setEmergencyOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    localStorage.setItem('namib-tasks', JSON.stringify(tasks))
  }, [tasks])

  const completedTasks = tasks.filter((task) => task.done).length
  const completion = Math.round((completedTasks / tasks.length) * 100)

  function toggleTask(id) {
    setTasks((current) =>
      current.map((task) => (task.id === id ? { ...task, done: !task.done } : task)),
    )
  }

  function toggleEquipment(id) {
    setEquipment((current) =>
      current.map((item) => (item.id === id ? { ...item, ready: !item.ready } : item)),
    )
  }

  function locateExplorer() {
    if (!navigator.geolocation) {
      setLocationMessage('La géolocalisation n’est pas disponible sur cet appareil.')
      return
    }

    setLocationMessage('Recherche de votre position…')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocation(`${coords.latitude.toFixed(4)}°, ${coords.longitude.toFixed(4)}°`)
        setLocationIsActual(true)
        setLocationMessage('Position fournie par le navigateur.')
      },
      () => setLocationMessage('Position indisponible. Vérifiez l’autorisation du navigateur.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  function selectTab(tab) {
    setActiveTab(tab)
    setMobileMenuOpen(false)
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenuOpen ? 'sidebar-open' : ''}`}>
        <a className="brand" href="#cockpit" onClick={() => selectTab('cockpit')}>
          <span className="brand-symbol"><Compass size={23} strokeWidth={1.8} /></span>
          <span className="brand-copy"><strong>NAMIB</strong><small>MISSION CONTROL</small></span>
        </a>

        <div className="mission-chip"><span className="pulse-dot" /> MISSION ACTIVE</div>

        <p className="nav-caption">ESPACE MISSION</p>
        <nav className="side-nav" aria-label="Navigation principale">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              className={`nav-item ${activeTab === id ? 'nav-item-active' : ''}`}
              key={id}
              onClick={() => selectTab(id)}
              aria-current={activeTab === id ? 'page' : undefined}
            >
              <Icon size={18} />
              <span>{label}</span>
              {id === 'tasks' && <span className="nav-count">{completedTasks}/{tasks.length}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="satellite-status"><span className="signal-bars"><i /><i /><i /><i /></span><span><strong>Liaison satellite</strong><small>Signal stable · 84%</small></span></div>
          <button className="emergency-button" onClick={() => setEmergencyOpen(true)}>
            <Siren size={18} /> <span>URGENCE</span>
          </button>
          <p className="sidebar-note">Mode démonstration · données fictives</p>
        </div>
      </aside>

      {mobileMenuOpen && <button className="menu-scrim" aria-label="Fermer le menu" onClick={() => setMobileMenuOpen(false)} />}

      <main className="main-content">
        <header className="topbar">
          <button className="menu-toggle" onClick={() => setMobileMenuOpen((open) => !open)} aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}>
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="breadcrumb"><span>MISSION NAMIB</span><ChevronRight size={14} /><strong>{tabs.find((tab) => tab.id === activeTab)?.label}</strong></div>
          <div className="topbar-right"><span className="local-clock">JOUR 04 <i /> 14:42 CAT</span><span className="avatar">SL</span></div>
        </header>

        <div className="page-content">
          {activeTab === 'cockpit' && (
            <Cockpit
              location={location}
                locationIsActual={locationIsActual}
              locationMessage={locationMessage}
              onLocate={locateExplorer}
              onTabChange={selectTab}
              onToggleTask={toggleTask}
              tasks={tasks}
              completion={completion}
            />
          )}
          {activeTab === 'tasks' && (
            <TasksPage tasks={tasks} onToggle={toggleTask} completed={completedTasks} completion={completion} />
          )}
          {activeTab === 'equipment' && (
            <EquipmentPage equipment={equipment} onToggle={toggleEquipment} />
          )}
          {activeTab === 'health' && <HealthPage />}
        </div>
      </main>

      {emergencyOpen && <EmergencyModal onClose={() => setEmergencyOpen(false)} location={location} />}

      <nav className="mobile-tabs" aria-label="Navigation mobile">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button className={activeTab === id ? 'mobile-tab active' : 'mobile-tab'} key={id} onClick={() => selectTab(id)}>
            <Icon size={19} /><span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

function PageHeading({ eyebrow, title, description, action }) {
  return (
    <div className="page-heading">
      <div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{description && <p className="page-description">{description}</p>}</div>
      {action}
    </div>
  )
}

function Cockpit({ location, locationIsActual, locationMessage, onLocate, onTabChange, onToggleTask, tasks, completion }) {
  return (
    <>
      <PageHeading eyebrow="JEUDI 03 DÉCEMBRE · JOUR 04" title={<>Bonjour, <span>Stéphane.</span></>} description="Voici la situation de votre camp avant la prochaine sortie." action={<span className="demo-badge"><span /> SIMULATION</span>} />

      <section className="hero-panel">
        <div className="hero-sky" aria-hidden="true"><div className="hero-sun" /><div className="dune dune-back" /><div className="dune dune-front" /></div>
        <div className="hero-content">
          <div className="hero-location"><MapPin size={14} /> BASE CAMP · DÉSERT DU NAMIB</div>
          <h2>Chaleur intense.<br /><span>Restez vigilant.</span></h2>
          <p>Les conditions demandent une bonne hydratation et des pauses régulières.</p>
          <button className="hero-action" onClick={() => onTabChange('health')}>Consulter mon état <ChevronRight size={16} /></button>
        </div>
        <div className="weather-circle"><Sun size={25} /><strong>38°</strong><span>RESSENTI 43°</span><small>CIEL DÉGAGÉ</small></div>
        <div className="hero-foot"><span><span className="pulse-dot" /> CONDITIONS SURVEILLÉES</span><span>Dernière mise à jour · 14:40</span></div>
      </section>

      <section className="alert-strip">
        <span className="alert-symbol"><AlertTriangle size={18} /></span>
        <div><strong>Vigilance chaleur</strong><span>Évitez les efforts soutenus entre 12 h et 16 h.</span></div>
        <span className="alert-level">ATTENTION</span>
      </section>

      <div className="section-title-row"><div><p className="eyebrow">LECTURE DU TERRAIN</p><h2>Environnement</h2></div><span className="updated-label"><span className="pulse-dot" /> Données simulées</span></div>
      <section className="metric-grid" aria-label="Mesures environnementales simulées">
        <Metric icon={Thermometer} tone="orange" label="TEMPÉRATURE" value="38°" detail="au sol · ressenti 43°" trend="Hausse" />
        <Metric icon={Droplets} tone="blue" label="HYGROMÉTRIE" value="12%" detail="air très sec" trend="Stable" />
        <Metric icon={Wind} tone="sage" label="VENT" value="24" unit="km/h" detail="nord-ouest" trend="− 3 km/h" />
        <Metric icon={Battery} tone="yellow" label="ÉNERGIE CAMP" value="78%" detail="panneaux solaires" trend="+12%" />
      </section>

      <section className="lower-grid">
        <article className="panel map-panel">
          <div className="panel-heading"><div><p className="eyebrow">GPS · {locationIsActual ? 'POSITION NAVIGATEUR' : 'POSITION SIMULÉE'}</p><h3>Autour du camp</h3></div><button className="icon-button" onClick={onLocate} aria-label="Utiliser ma position GPS"><LocateFixed size={17} /></button></div>
          <div className="map-visual">
            <div className="map-contours" />
            <span className="map-path path-one" /><span className="map-path path-two" />
            <div className="map-camp"><span><Compass size={17} /></span><small>BASE</small></div>
            <div className="map-rover"><span><span /></span><small>QRX16</small></div>
            <span className="map-coordinate coordinate-one">DUNE 04</span><span className="map-coordinate coordinate-two">SECTEUR N</span>
            <div className="map-caption"><MapPin size={12} /><strong>{location}</strong></div>
          </div>
          {locationMessage && <p className="location-message" role="status">{locationMessage}</p>}
        </article>

        <article className="panel task-panel">
          <div className="panel-heading"><div><p className="eyebrow">ROUTINE DU JOUR</p><h3>Prochaines tâches</h3></div><button className="plain-link" onClick={() => onTabChange('tasks')}>Tout voir <ChevronRight size={15} /></button></div>
          <div className="task-progress"><span><strong>{completion}%</strong> complété</span><div className="progress-track"><span style={{ width: `${completion}%` }} /></div></div>
          <div className="task-list compact">
            {tasks.slice(0, 3).map((task) => <TaskRow key={task.id} task={task} onToggle={onToggleTask} compact />)}
          </div>
        </article>
      </section>
      <p className="safety-footnote"><Shield size={13} /> Toutes les valeurs affichées sont fictives et servent uniquement à la démonstration.</p>
    </>
  )
}

function Metric({ icon: Icon, tone, label, value, unit, detail, trend }) {
  const down = trend.includes('−')
  return (
    <article className={`metric-card tone-${tone}`}>
      <div className="metric-top"><span className="metric-icon"><Icon size={18} /></span><span className="metric-trend">{down ? <ArrowDownRight size={13} /> : <ArrowUpRight size={13} />}{trend}</span></div>
      <p className="metric-label">{label}</p>
      <div className="metric-value">{value}<small>{unit}</small></div>
      <p className="metric-detail">{detail}</p>
    </article>
  )
}

function TaskRow({ task, onToggle, compact = false }) {
  return (
    <button className={`task-row ${task.done ? 'task-done' : ''} ${compact ? 'task-compact' : ''}`} onClick={() => onToggle(task.id)}>
      <span className="task-checkbox">{task.done && <Check size={14} />}</span>
      <span className="task-copy"><strong>{task.title}</strong><small>{task.time}</small></span>
      <span className="task-state">{task.done ? 'TERMINÉ' : 'À FAIRE'}</span>
    </button>
  )
}

function TasksPage({ tasks, onToggle, completed, completion }) {
  return (
    <>
      <PageHeading eyebrow="ROUTINES & PROTOCOLES" title="Check-list mission" description="Cochez chaque étape une fois vérifiée. Votre progression reste sur cet appareil." />
      <section className="panel checklist-panel">
        <div className="checklist-summary"><div className="summary-icon"><CheckCircle2 size={21} /></div><div><strong>{completed} tâches terminées</strong><span>Continuez étape par étape, sans vous presser.</span></div><b>{completion}%</b></div>
        <div className="progress-track checklist-progress"><span style={{ width: `${completion}%` }} /></div>
        <div className="task-list">{tasks.map((task) => <TaskRow key={task.id} task={task} onToggle={onToggle} />)}</div>
        <p className="panel-footnote">Progression enregistrée automatiquement dans le stockage local de ce navigateur.</p>
      </section>
      <div className="info-note"><AlertTriangle size={17} /><span>En mission réelle, suivez les procédures validées par votre équipe et vérifiez physiquement chaque équipement.</span></div>
    </>
  )
}

function EquipmentPage({ equipment, onToggle }) {
  const readyCount = equipment.filter((item) => item.ready).length
  return (
    <>
      <PageHeading eyebrow="SORTIE EXTRAVÉHICULAIRE" title="Prêt pour le terrain ?" description="Vérifiez le matériel nécessaire avant de quitter le camp." action={<span className="equipment-count">{readyCount}/{equipment.length} prêts</span>} />
      <div className="equipment-grid">
        {equipment.map(({ id, icon: Icon, name, detail, ready }) => (
          <button className={`equipment-card ${ready ? 'equipment-ready' : 'equipment-check'}`} key={id} onClick={() => onToggle(id)}>
            <span className="equipment-icon"><Icon size={21} /></span>
            <span className="equipment-copy"><small>{ready ? 'VÉRIFIÉ' : 'À VÉRIFIER'}</small><strong>{name}</strong><span>{detail}</span></span>
            <span className="equipment-status">{ready ? <CheckCircle2 size={19} /> : <AlertTriangle size={19} />}</span>
          </button>
        ))}
      </div>
      <section className="panel departure-panel"><div className="departure-icon"><Compass size={21} /></div><div><p className="eyebrow">AVANT LE DÉPART</p><h3>Un dernier contrôle visuel</h3><p>La vérification numérique ne remplace pas l’inspection réelle de votre paquetage.</p></div><span className="departure-tag">DURÉE PRÉVUE · 4 JOURS</span></section>
      <p className="safety-footnote"><Shield size={13} /> Statuts de démonstration modifiables ; ils ne reflètent aucun matériel connecté.</p>
    </>
  )
}

function HealthPage() {
  const [testState, setTestState] = useState('ready')
  const [testResult, setTestResult] = useState(null)
  const reactionStartedAt = useRef(null)

  useEffect(() => {
    if (testState !== 'waiting') return undefined

    const timer = window.setTimeout(() => {
      reactionStartedAt.current = performance.now()
      setTestState('active')
    }, 1200 + Math.random() * 1800)

    return () => window.clearTimeout(timer)
  }, [testState])

  useEffect(() => {
    if (testState !== 'active') return undefined

    function recordReaction(event) {
      if (event.type === 'keydown' && event.repeat) return
      setTestResult(Math.round(performance.now() - reactionStartedAt.current))
      setTestState('done')
    }

    window.addEventListener('keydown', recordReaction)
    return () => window.removeEventListener('keydown', recordReaction)
  }, [testState])

  function handleReactionButton() {
    if (testState === 'ready' || testState === 'done') {
      setTestResult(null)
      setTestState('waiting')
    } else if (testState === 'active') {
      setTestResult(Math.round(performance.now() - reactionStartedAt.current))
      setTestState('done')
    }
  }

  const testText = testState === 'active' ? 'APPUYEZ' : testState === 'waiting' ? 'ATTENDEZ' : testState === 'done' ? 'REFAIRE' : 'DÉMARRER'

  return (
    <>
      <PageHeading eyebrow="TÉLÉ-ASSISTANCE · DONNÉES SIMULÉES" title="Vigilance & bien-être" description="Exemple d’écran de suivi — aucune mesure corporelle n’est réellement collectée." action={<span className="demo-badge"><span /> SIMULATION</span>} />
      <div className="health-grid">
        <article className="panel health-card"><span className="health-icon pulse"><HeartPulse size={19} /></span><p className="metric-label">FRÉQUENCE CARDIAQUE</p><div className="health-reading">72 <small>bpm</small></div><div className="health-status"><span className="status-dot green-dot" /> Exemple de valeur normale</div><div className="mini-chart"><svg viewBox="0 0 300 48" preserveAspectRatio="none" aria-label="Courbe simulée"><path d="M0 26h34l8-2 8 3 8-1 8-20 8 36 8-18 8 3h37l8-1 8 2 8-1 8-22 8 40 8-18 8 2h36l9-2 9 2 8-1 8-18 8 34 8-16 8 2h20" /></svg></div></article>
        <article className="panel health-card"><span className="health-icon temperature"><Thermometer size={19} /></span><p className="metric-label">TEMPÉRATURE CORPORELLE</p><div className="health-reading">37.2° <small>C</small></div><div className="health-status"><span className="status-dot green-dot" /> Exemple de valeur normale</div><div className="health-range"><span>35°</span><i><b /></i><span>39°</span></div></article>
      </div>
      <section className="reaction-panel">
        <div className="reaction-copy"><p className="eyebrow">PROTOCOLE INTERACTIF</p><h2>Test de temps de réaction</h2><p>Lancez le test, attendez que le bouton s’allume, puis appuyez. Ceci n’est pas un diagnostic de vigilance.</p>{testResult !== null && <span className="reaction-result">Votre temps : <strong>{testResult} ms</strong> · résultat de démonstration</span>}</div>
        <button data-reaction-button className={`reaction-button reaction-${testState}`} onClick={handleReactionButton} aria-label="Démarrer ou effectuer le test de réaction">{testText}</button>
      </section>
      <div className="info-note"><Shield size={17} /><span>Les indicateurs affichés sont des exemples. Ils ne constituent pas une surveillance médicale et ne déclenchent aucune alerte vers un QG.</span></div>
    </>
  )
}

function EmergencyModal({ onClose, location }) {
  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="emergency-modal" role="dialog" aria-modal="true" aria-labelledby="emergency-title">
        <button className="modal-close" onClick={onClose} aria-label="Fermer"><X size={19} /></button>
        <span className="modal-siren"><Siren size={25} /></span>
        <p className="eyebrow">FONCTION DE DÉMONSTRATION</p>
        <h2 id="emergency-title">Besoin d’assistance ?</h2>
        <p className="modal-copy">En situation réelle, contactez les services de secours par votre moyen de communication opérationnel. Cette interface n’envoie aucun signal.</p>
        <div className="modal-location"><MapPin size={16} /><span><small>POSITION AFFICHÉE</small><strong>{location}</strong></span></div>
        <button className="modal-confirm" onClick={onClose}>Compris, fermer</button>
      </section>
    </div>
  )
}

export default App
