import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, Battery, Check,
  CheckCircle2, ChevronRight, Compass, Droplets, HeartPulse, LocateFixed,
  MapPin, Menu, Radio, Route, Shield, Siren, Sun, Thermometer, Wind, X,
} from 'lucide-react'

const defaultTasks = [
  { id: 'water', title: 'Contrôle des réserves d’eau', time: '06:30 · Camp', done: true, category: 'Survie', recurrence: 'Quotidienne' },
  { id: 'health', title: 'Bilan physiologique', time: '07:00 · Protocole santé', done: true, category: 'Santé', recurrence: 'Quotidienne' },
  { id: 'solar', title: 'Inspection des panneaux solaires', time: '09:30 · Zone nord', done: false, category: 'Camp' },
  { id: 'radio', title: 'Test radio et balise de détresse', time: 'Avant chaque sortie', done: false, category: 'Sécurité', recurrence: 'Avant chaque sortie' },
  { id: 'weather', title: 'Relevé météo et décision de départ', time: '14:45 · Camp', done: false, category: 'Protocole' },
]
const defaultEquipment = [
  { id: 'phone', icon: Battery, name: 'Batterie du terminal', detail: 'Mesure du navigateur indisponible · contrôle manuel', ready: false },
  { id: 'radio', icon: Radio, name: 'Radio satellite', detail: 'Batterie simulée 92% · test liaison requis', ready: true },
  { id: 'water', icon: Droplets, name: 'Réserve d’eau', detail: '12 L actuellement disponibles', ready: false },
  { id: 'food', icon: Activity, name: 'Réserve alimentaire', detail: 'Rations à vérifier pour 4 jours', ready: true },
  { id: 'safety', icon: Shield, name: 'Équipements de sécurité', detail: 'Balise, trousse médicale, protection chaleur', ready: false },
]
const tabs = [
  { id: 'cockpit', label: 'Cockpit', icon: Compass },
  { id: 'tasks', label: 'Check-list', icon: CheckCircle2 },
  { id: 'equipment', label: 'Équipement', icon: Shield },
  { id: 'health', label: 'Vigilance', icon: HeartPulse },
]
const hazards = [
  { id: 'heat', level: 'ATTENTION', title: 'Risque de chaleur', detail: 'Évitez les efforts soutenus entre 12 h et 16 h. Hydratation recommandée : 250 ml toutes les 20 minutes.', active: true },
  { id: 'snake', level: 'INFO', title: 'Détection CH2019', detail: 'Aucun signalement récent autour du camp. Le capteur est en mode simulation.', active: false },
  { id: 'storm', level: 'INFO', title: 'Orage / vent violent', detail: 'Pas d’alerte météo simulée pour les prochaines heures.', active: false },
]

const namibPosition = { latitude: -24.45, longitude: 15.33 }
const demoWeather = {
  current: { temperature_2m: 38, apparent_temperature: 43, relative_humidity_2m: 12, wind_speed_10m: 24, wind_gusts_10m: 31, precipitation: 0, weather_code: 0, time: new Date().toISOString() },
  hourly: { time: [], temperature_2m: [], precipitation_probability: [], wind_speed_10m: [], wind_gusts_10m: [] },
  daily: { time: [], temperature_2m_max: [], relative_humidity_2m_mean: [], wind_speed_10m_max: [] },
}

function readStorage(key, fallback) {
  try { const value = JSON.parse(localStorage.getItem(key)); return value ?? fallback } catch { return fallback }
}

function readTaskList() {
  const saved = readStorage('namib-tasks-v2', defaultTasks)
  if (!Array.isArray(saved)) return defaultTasks
  return saved.map((task) => {
    const original = defaultTasks.find((item) => item.id === task.id)
    return { ...original, ...task, recurrence: task.recurrence ?? original?.recurrence ?? 'Ponctuelle' }
  })
}

function localDayKey() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function distanceInKm(from, to) {
  const radians = (degrees) => degrees * Math.PI / 180
  const latDelta = radians(to.latitude - from.latitude)
  const lonDelta = radians(to.longitude - from.longitude)
  const value = Math.sin(latDelta / 2) ** 2 + Math.cos(radians(from.latitude)) * Math.cos(radians(to.latitude)) * Math.sin(lonDelta / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value))
}

function nextRobotState(state) {
  if (state === 'En veille') return 'Mission simulée'
  if (state === 'Mission simulée') return 'Retour au camp'
  return 'En veille'
}

function App() {
  const [activeTab, setActiveTab] = useState('cockpit')
  const [tasks, setTasks] = useState(readTaskList)
  const [equipment, setEquipment] = useState(() => {
    const saved = readStorage('namib-equipment-v2', [])
    const list = Array.isArray(saved) ? saved : []
    return defaultEquipment.map(({ icon, ...item }) => ({ ...item, ...list.find((savedItem) => savedItem.id === item.id) }))
  })
  const [location, setLocation] = useState('24°27′ S, 15°20′ E')
  const [locationActual, setLocationActual] = useState(false)
  const [locationMessage, setLocationMessage] = useState('')
  const [locationShareAccepted, setLocationShareAccepted] = useState(() => readStorage('namib-location-share-accepted', false))
  const [locationConsentOpen, setLocationConsentOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [emergencyOpen, setEmergencyOpen] = useState(false)
  const [robotState, setRobotState] = useState(() => readStorage('namib-rover', 'En veille'))
  const [alertList, setAlertList] = useState(() => {
    const saved = readStorage('namib-alerts', hazards)
    return Array.isArray(saved) ? saved : hazards
  })
  const [departureHours, setDepartureHours] = useState(4)
  const [position, setPosition] = useState(namibPosition)
  const [weather, setWeather] = useState(() => readStorage('namib-weather-cache', demoWeather))
  const [weatherStatus, setWeatherStatus] = useState(() => navigator.onLine ? 'loading' : 'offline')
  const [isOnline, setIsOnline] = useState(() => navigator.onLine)
  const [phoneBattery, setPhoneBattery] = useState(null)
  const [vitals, setVitals] = useState(() => readStorage('namib-vitals', { heartRate: 72, bodyTemp: 37.2, reactionMs: null }))

  useEffect(() => {
    let batteryManager
    const updateBattery = () => setPhoneBattery({ level: Math.round(batteryManager.level * 100), charging: batteryManager.charging })
    if (!navigator.getBattery) return undefined
    navigator.getBattery().then((battery) => {
      batteryManager = battery
      updateBattery()
      battery.addEventListener('levelchange', updateBattery)
      battery.addEventListener('chargingchange', updateBattery)
    }).catch(() => {})
    return () => {
      if (batteryManager) {
        batteryManager.removeEventListener('levelchange', updateBattery)
        batteryManager.removeEventListener('chargingchange', updateBattery)
      }
    }
  }, [])

  useEffect(() => {
    function online() { setIsOnline(true); setWeatherStatus('loading') }
    function offline() { setIsOnline(false); setWeatherStatus('offline') }
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    return () => { window.removeEventListener('online', online); window.removeEventListener('offline', offline) }
  }, [])

  useEffect(() => {
    if (!isOnline) { setWeatherStatus('offline'); return undefined }
    const controller = new AbortController()
    const query = new URLSearchParams({
      latitude: String(position.latitude), longitude: String(position.longitude),
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,wind_gusts_10m,precipitation,weather_code',
      hourly: 'temperature_2m,precipitation_probability,wind_speed_10m,wind_gusts_10m',
      daily: 'temperature_2m_max,relative_humidity_2m_mean,wind_speed_10m_max',
      past_days: '4', forecast_days: '2', timezone: 'auto',
    })
    fetch(`https://api.open-meteo.com/v1/forecast?${query}`, { signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error('Weather service unavailable'); return response.json() })
      .then((data) => {
        if (!data.current || !data.hourly || !data.daily) throw new Error('Incomplete weather data')
        setWeather(data)
        localStorage.setItem('namib-weather-cache', JSON.stringify(data))
        setWeatherStatus('live')
      })
      .catch((error) => {
        if (error.name === 'AbortError') return
        setWeather(readStorage('namib-weather-cache', demoWeather))
        setWeatherStatus('fallback')
      })
    return () => controller.abort()
  }, [position, isOnline])

  useEffect(() => localStorage.setItem('namib-tasks-v2', JSON.stringify(tasks)), [tasks])
  useEffect(() => localStorage.setItem('namib-equipment-v2', JSON.stringify(equipment)), [equipment])
  useEffect(() => localStorage.setItem('namib-rover', JSON.stringify(robotState)), [robotState])
  useEffect(() => localStorage.setItem('namib-alerts', JSON.stringify(alertList)), [alertList])
  useEffect(() => localStorage.setItem('namib-vitals', JSON.stringify(vitals)), [vitals])
  useEffect(() => {
    setTasks((list) => list.map((task) => task.recurrence === 'Quotidienne' && task.done && task.lastDoneAt && task.lastDoneAt !== localDayKey() ? { ...task, done: false } : task))
  }, [])
  useEffect(() => {
    if (robotState !== 'Retour au camp') return undefined
    const timer = window.setTimeout(() => setRobotState('En veille'), 6000)
    return () => window.clearTimeout(timer)
  }, [robotState])

  const completed = tasks.filter((task) => task.done).length
  const completion = tasks.length ? Math.round(completed / tasks.length * 100) : 0
  const activeAlerts = alertList.filter((item) => item.active).length
  const vigilanceStatus = vitals.bodyTemp >= 39 || vitals.heartRate >= 120 || vitals.reactionMs >= 800 ? 'Critique' : vitals.bodyTemp >= 38 || vitals.heartRate >= 100 || vitals.reactionMs >= 600 ? 'À surveiller' : 'Stable'
  const equipmentData = equipment.map((item) => ({
    ...item,
    ...(item.id === 'food' ? { detail: `Rations à vérifier pour ${departureHours} jours` } : {}),
    ...(item.id === 'phone' && phoneBattery ? { ready: phoneBattery.level >= 50, detail: `${phoneBattery.level}%${phoneBattery.charging ? ' · en charge' : ''} · mesure navigateur` } : {}),
    icon: defaultEquipment.find((entry) => entry.id === item.id)?.icon ?? Shield,
  }))
  const readyCount = equipmentData.filter((item) => item.ready).length

  function toggleTask(id) { setTasks((list) => list.map((task) => {
    if (task.id !== id) return task
    const done = !task.done
    return { ...task, done, lastDoneAt: done ? localDayKey() : task.lastDoneAt }
  })) }
  function toggleEquipment(id) { setEquipment((list) => list.map((item) => item.id === id ? { ...item, ready: !item.ready } : item)) }
  function addTask(title, recurrence) {
    const clean = title.trim()
    if (!clean) return
    setTasks((list) => [...list, { id: crypto.randomUUID(), title: clean, recurrence, time: 'À planifier · Camp', done: false, category: 'Ajoutée' }])
  }
  function notifyAlert() {
    if ('vibrate' in navigator) navigator.vibrate([180, 90, 180])
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      if (!AudioContextClass) return
      const context = new AudioContextClass()
      ;[0, 0.22].forEach((delay) => {
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.frequency.value = 880
        gain.gain.setValueAtTime(0.0001, context.currentTime + delay)
        gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + delay + 0.015)
        gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + delay + 0.13)
        oscillator.connect(gain); gain.connect(context.destination)
        oscillator.start(context.currentTime + delay); oscillator.stop(context.currentTime + delay + 0.14)
      })
      window.setTimeout(() => context.close(), 600)
    } catch { /* Audio may require a browser gesture. */ }
  }
  function toggleHazard(id) {
    const alert = alertList.find((item) => item.id === id)
    if (!alert?.active) notifyAlert()
    setAlertList((list) => list.map((item) => item.id === id ? { ...item, active: !item.active } : item))
  }
  function locate() {
    if (!navigator.geolocation) { setLocationMessage('La géolocalisation n’est pas disponible sur cet appareil.'); return }
    setLocationMessage('Recherche de votre position…')
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setLocation(`${coords.latitude.toFixed(4)}°, ${coords.longitude.toFixed(4)}°`)
      setPosition({ latitude: coords.latitude, longitude: coords.longitude })
      setLocationActual(true); setLocationMessage('Position fournie par le navigateur.')
    }, () => setLocationMessage('Position indisponible. Vérifiez l’autorisation du navigateur.'), { enableHighAccuracy: true, timeout: 10000 })
  }
  function requestLocation() {
    if (locationShareAccepted) locate()
    else setLocationConsentOpen(true)
  }
  function acceptLocationSharing() {
    localStorage.setItem('namib-location-share-accepted', 'true')
    setLocationShareAccepted(true)
    setLocationConsentOpen(false)
    locate()
  }
  function selectTab(tab) { setActiveTab(tab); setMobileMenuOpen(false) }

  return <div className="app-shell">
    <aside className={`sidebar ${mobileMenuOpen ? 'sidebar-open' : ''}`}>
      <a className="brand" href="#cockpit" onClick={() => selectTab('cockpit')}><span className="brand-symbol"><Compass size={23} /></span><span className="brand-copy"><strong>NAMIB</strong><small>MISSION CONTROL</small></span></a>
      <div className="mission-chip"><span className="pulse-dot" /> MISSION ACTIVE</div>
      <p className="nav-caption">ESPACE MISSION</p>
      <nav className="side-nav" aria-label="Navigation principale">{tabs.map(({ id, label, icon: Icon }) => <button className={`nav-item ${activeTab === id ? 'nav-item-active' : ''}`} key={id} onClick={() => selectTab(id)} aria-current={activeTab === id ? 'page' : undefined}><Icon size={18} /><span>{label}</span>{id === 'tasks' && <span className="nav-count">{completed}/{tasks.length}</span>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="satellite-status"><span className="signal-bars"><i /><i /><i /><i /></span><span><strong>Liaison satellite</strong><small>Simulation · signal 84%</small></span></div><button className="emergency-button" onClick={() => setEmergencyOpen(true)}><Siren size={18} /><span>URGENCE</span></button><p className="sidebar-note">Prototype · données simulées</p></div>
    </aside>
    {mobileMenuOpen && <button className="menu-scrim" aria-label="Fermer le menu" onClick={() => setMobileMenuOpen(false)} />}
    <main className="main-content">
      <header className="topbar"><button className="menu-toggle" onClick={() => setMobileMenuOpen((open) => !open)} aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}>{mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}</button><div className="breadcrumb"><span>MISSION NAMIB</span><ChevronRight size={14} /><strong>{tabs.find((tab) => tab.id === activeTab)?.label}</strong></div><div className="topbar-right"><span className="local-clock">JOUR 04 <i /> 14:42 CAT</span><span className="avatar">SL</span></div></header>
      <div className="page-content">
        {activeTab === 'cockpit' && <Cockpit location={location} locationActual={locationActual} locationMessage={locationMessage} position={position} onLocate={requestLocation} onTabChange={selectTab} onToggleTask={toggleTask} tasks={tasks} completion={completion} alerts={alertList} activeAlerts={activeAlerts} onToggleHazard={toggleHazard} robotState={robotState} setRobotState={setRobotState} weather={weather} weatherStatus={weatherStatus} phoneBattery={phoneBattery} vigilanceStatus={vigilanceStatus} readyCount={readyCount} equipmentCount={equipmentData.length} />}
        {activeTab === 'tasks' && <TasksPage tasks={tasks} onToggle={toggleTask} onAdd={addTask} completed={completed} completion={completion} />}
        {activeTab === 'equipment' && <EquipmentPage equipment={equipmentData} onToggle={toggleEquipment} readyCount={readyCount} departureHours={departureHours} setDepartureHours={setDepartureHours} onTabChange={selectTab} />}
        {activeTab === 'health' && <HealthPage vitals={vitals} setVitals={setVitals} onEmergency={() => setEmergencyOpen(true)} onAlert={notifyAlert} />}
      </div>
    </main>
    {emergencyOpen && <EmergencyModal onClose={() => setEmergencyOpen(false)} location={location} onStartReturn={() => setRobotState('Retour au camp')} />}
    {locationConsentOpen && <LocationSharingModal onCancel={() => setLocationConsentOpen(false)} onConfirm={acceptLocationSharing} />}
    <nav className="mobile-tabs" aria-label="Navigation mobile">{tabs.map(({ id, label, icon: Icon }) => <button className={activeTab === id ? 'mobile-tab active' : 'mobile-tab'} key={id} onClick={() => selectTab(id)}><Icon size={19} /><span>{label}</span></button>)}</nav>
  </div>
}

function PageHeading({ eyebrow, title, description, action }) { return <div className="page-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{description && <p className="page-description">{description}</p>}</div>{action}</div> }

function Cockpit({ location, locationActual, locationMessage, position, onLocate, onTabChange, onToggleTask, tasks, completion, alerts, activeAlerts, onToggleHazard, robotState, setRobotState, weather, weatherStatus, phoneBattery, vigilanceStatus, readyCount, equipmentCount }) {
  const active = alerts.filter((alert) => alert.active)
  const currentWeather = weather.current || demoWeather.current
  const todayKey = String(currentWeather.time || '').slice(0, 10) || localDayKey()
  const dailyRows = (weather.daily?.time || []).map((date, index) => ({ date, temp: weather.daily.temperature_2m_max?.[index], humidity: weather.daily.relative_humidity_2m_mean?.[index], wind: weather.daily.wind_speed_10m_max?.[index] })).filter((row) => row.temp != null && row.date <= todayKey).slice(-4)
  const hourlyTimes = weather.hourly?.time || []
  const currentHour = String(currentWeather.time || '').slice(0, 13)
  const firstHour = Math.max(0, hourlyTimes.findIndex((time) => time.slice(0, 13) >= currentHour))
  const upcoming = hourlyTimes.slice(firstHour, firstHour + 4).map((time, index) => ({ time, temp: weather.hourly.temperature_2m?.[firstHour + index], rain: weather.hourly.precipitation_probability?.[firstHour + index], gust: weather.hourly.wind_gusts_10m?.[firstHour + index] }))
  const temp = Math.round(currentWeather.temperature_2m ?? 38)
  const feels = Math.round(currentWeather.apparent_temperature ?? 43)
  const heatRisk = feels >= 42
  const stormRisk = upcoming.some((hour) => (hour.rain ?? 0) >= 60 || (hour.gust ?? 0) >= 55)
  const distanceFromCamp = distanceInKm(namibPosition, position)
  return <>
    <PageHeading eyebrow="JEUDI 03 DÉCEMBRE · JOUR 04" title={<>Bonjour, <span>Stéphane.</span></>} description="Vue de situation avant votre prochaine sortie. Vérifiez les alertes et le paquetage avant tout départ." action={<span className="demo-badge"><span /> SIMULATION</span>} />
    <section className="hero-panel"><div className="hero-sky" aria-hidden="true"><div className="hero-sun" /><div className="dune dune-back" /><div className="dune dune-front" /></div><div className="hero-content"><div className="hero-location"><MapPin size={14} /> BASE CAMP · DÉSERT DU NAMIB</div><h2>Chaleur intense.<br /><span>Restez vigilant.</span></h2><p>38 °C · ressenti 43 °C. Hydratez-vous et privilégiez le repos aux heures chaudes.</p><button className="hero-action" onClick={() => onTabChange('health')}>Consulter ma vigilance <ChevronRight size={16} /></button></div><div className="weather-circle"><Sun size={25} /><strong>38°</strong><span>RESSENTI 43°</span><small>CIEL DÉGAGÉ</small></div><div className="hero-foot"><span><span className="pulse-dot" /> CONDITIONS SIMULÉES</span><span>Mise à jour · 14:40 CAT</span></div></section>
    <section className={`alert-strip ${alerts.some((item) => item.id === 'heat' && item.active) ? 'alert-active' : ''}`}><span className="alert-symbol"><AlertTriangle size={18} /></span><div><strong>{activeAlerts ? `${activeAlerts} alerte${activeAlerts > 1 ? 's' : ''} active${activeAlerts > 1 ? 's' : ''}` : 'Aucune alerte active'}</strong><span>{active.length ? active.map((item) => item.title).join(' · ') : 'Surveillance météo et périphérique en mode simulation.'}</span></div><span className="alert-level">{active.length ? 'À CONSULTER' : 'OK'}</span></section>
    <div className="section-title-row"><div><p className="eyebrow">LECTURE DU TERRAIN</p><h2>Environnement</h2></div><span className="updated-label"><span className="pulse-dot" /> Données simulées</span></div>
    <section className="metric-grid" aria-label="Mesures environnementales simulées"><Metric icon={Thermometer} tone="orange" label="TEMPÉRATURE" value="38°" detail="au sol · ressenti 43°" trend="Hausse" /><Metric icon={Droplets} tone="blue" label="HYGROMÉTRIE" value="12%" detail="air très sec" trend="Stable" /><Metric icon={Wind} tone="sage" label="VENT" value="24" unit="km/h" detail="nord-ouest" trend="− 3 km/h" /><Metric icon={Battery} tone="yellow" label="ÉNERGIE CAMP" value="78%" detail="panneaux solaires" trend="+12%" /></section>
    <section className="panel weather-live"><div className="panel-heading"><div><p className="eyebrow">MÉTÉO DU SECTEUR</p><h3>Conditions actuelles</h3></div><span className={`forecast-tag weather-${weatherStatus}`}>{weatherStatus === 'live' ? 'DONNÉES EN DIRECT' : weatherStatus === 'loading' ? 'CHARGEMENT' : weatherStatus === 'offline' ? 'HORS LIGNE' : 'DERNIÈRE DONNÉE / DÉMO'}</span></div><div className="weather-live-grid"><div><small>Température</small><strong>{temp}°C</strong></div><div><small>Ressenti</small><strong>{feels}°C</strong></div><div><small>Humidité</small><strong>{Math.round(currentWeather.relative_humidity_2m ?? 12)}%</strong></div><div><small>Vent</small><strong>{Math.round(currentWeather.wind_speed_10m ?? 24)} km/h</strong></div></div><div className="live-risk-row"><span className={heatRisk ? 'risk-pill risk-high' : 'risk-pill'}>{heatRisk ? 'Risque chaleur élevé' : 'Chaleur sous seuil'}</span><span className={stormRisk ? 'risk-pill risk-high' : 'risk-pill'}>{stormRisk ? 'Vent / pluie à surveiller' : 'Pas de risque météo immédiat détecté'}</span><small>Mise à jour météo : {currentWeather.time ? new Date(currentWeather.time).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '—'}</small></div></section>
    <section className="forecast-live-grid">
      <article className="panel forecast-panel"><div className="panel-heading"><div><p className="eyebrow">HISTORIQUE · DERNIERS JOURS</p><h3>Relevés météo</h3></div><span className="forecast-tag">{weatherStatus === 'live' ? 'LIVE' : 'CACHE / DÉMO'}</span></div>{dailyRows.length ? dailyRows.map((row) => <div className="history-row" key={row.date}><span>{new Date(`${row.date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short' })}</span><strong>{Math.round(row.temp)}°</strong><i style={{ '--bar': `${Math.max(8, Math.min(100, row.temp * 2))}%` }} /><small>{Math.round(row.humidity ?? 0)}% HR · vent {Math.round(row.wind ?? 0)}</small></div>) : <p className="forecast-note">L’historique météo sera disponible dès la réponse du service.</p>}</article>
      <article className="panel forecast-panel"><div className="panel-heading"><div><p className="eyebrow">PRÉVISION · PROCHAINES HEURES</p><h3>Fenêtre de sortie</h3></div><Sun size={18} color="#b68a52" /></div>{upcoming.length ? <div className="hourly-forecast">{upcoming.map((hour) => <div key={hour.time}><small>{new Date(hour.time).toLocaleTimeString('fr-FR', { hour: '2-digit' })} h</small><Sun size={16} /><b>{Math.round(hour.temp ?? 0)}°</b><small>{Math.round(hour.rain ?? 0)}% pluie</small></div>)}</div> : <p className="forecast-note">Les prévisions seront disponibles dès la réponse du service.</p>}<p className="forecast-note"><AlertTriangle size={13} /> Les risques sont des indicateurs météo, à confirmer sur le terrain.</p></article>
    </section>
    <section className="forecast-grid">
      <article className="panel forecast-panel"><div className="panel-heading"><div><p className="eyebrow">TENDANCE · 4 JOURS</p><h3>Conditions du camp</h3></div><span className="forecast-tag">SIMULÉ</span></div><div className="history-row"><span>J−3</span><strong>35°</strong><i style={{ '--bar': '48%' }} /><small>18% HR · vent 16</small></div><div className="history-row"><span>J−2</span><strong>36°</strong><i style={{ '--bar': '58%' }} /><small>15% HR · vent 20</small></div><div className="history-row"><span>J−1</span><strong>37°</strong><i style={{ '--bar': '68%' }} /><small>13% HR · vent 27</small></div><div className="history-row current"><span>Aujourd’hui</span><strong>38°</strong><i style={{ '--bar': '78%' }} /><small>12% HR · vent 24</small></div></article>
      <article className="panel forecast-panel"><div className="panel-heading"><div><p className="eyebrow">PRÉVISION · PROCHAINES HEURES</p><h3>Fenêtre de sortie</h3></div><Sun size={18} color="#b68a52" /></div><div className="hourly-forecast"><div><small>15 h</small><Sun size={16} /><b>39°</b></div><div><small>17 h</small><Sun size={16} /><b>35°</b></div><div><small>19 h</small><Sun size={16} /><b>29°</b></div><div><small>21 h</small><span className="forecast-moon">◐</span><b>25°</b></div></div><p className="forecast-note"><AlertTriangle size={13} /> Départ conseillé après 17 h, selon cette simulation.</p></article>
    </section>
    <div className="route-distance"><Route size={15} />{locationActual ? `Distance GPS en ligne droite depuis le camp : ${distanceFromCamp.toFixed(1)} km` : 'Activez le GPS pour calculer la distance au camp.'}</div>
    <section className="lower-grid">
      <article className="panel map-panel"><div className="panel-heading"><div><p className="eyebrow">GPS · {locationActual ? 'POSITION NAVIGATEUR' : 'POSITION SIMULÉE'}</p><h3>Itinéraire et assistance</h3></div><button className="icon-button" onClick={onLocate} aria-label="Utiliser ma position GPS"><LocateFixed size={17} /></button></div><MissionMap position={position} robotState={robotState} /><div className="map-visual"><div className="map-contours" /><span className="map-path path-one" /><span className="map-path path-two" /><div className="map-camp"><span><Compass size={17} /></span><small>BASE</small></div><div className="map-rover"><span><span /></span><small>QRX16</small></div><span className="map-coordinate coordinate-one">DUNE 04</span><span className="map-coordinate coordinate-two">SECTEUR N</span><div className="map-caption"><MapPin size={12} /><strong>{location}</strong></div></div>{locationMessage && <p className="location-message" role="status">{locationMessage}</p>}<div className="route-summary"><Route size={15} /><span>Camp → Dune 04 → zone nord</span><strong>6,2 km · aller-retour</strong></div><div className="robot-control"><span className="status-dot green-dot" /><span><b>QRX16</b><small>Robot assistant · {robotState}</small></span><button className="small-action" disabled={robotState === 'Retour au camp'} onClick={() => setRobotState(nextRobotState(robotState))}>{robotState === 'En veille' ? 'Lancer' : robotState === 'Retour au camp' ? 'Retour en cours' : 'Rappeler au camp'}</button></div></article>
      <article className="panel task-panel"><div className="panel-heading"><div><p className="eyebrow">ROUTINE DU JOUR</p><h3>Prochaines tâches</h3></div><button className="plain-link" onClick={() => onTabChange('tasks')}>Tout voir <ChevronRight size={15} /></button></div><div className="task-progress"><span><strong>{completion}%</strong> complété</span><div className="progress-track"><span style={{ width: `${completion}%` }} /></div></div><div className="task-list compact">{tasks.filter((task) => !task.done).slice(0, 3).map((task) => <TaskRow key={task.id} task={task} onToggle={onToggleTask} compact />)}{!tasks.some((task) => !task.done) && <p className="empty-state">Toutes les tâches sont terminées.</p>}</div></article>
    </section>
    <SituationPanel location={location} locationActual={locationActual} phoneBattery={phoneBattery} robotState={robotState} vigilanceStatus={vigilanceStatus} readyCount={readyCount} equipmentCount={equipmentCount} onTabChange={onTabChange} />
    <div className="section-title-row extra-section"><div><p className="eyebrow">PRÉVENTION</p><h2>Alertes et capteurs</h2></div><span className="updated-label">CH2019 · simulation</span></div>
    <section className="hazard-grid">{alerts.map((alert) => <article className={`panel hazard-card ${alert.active ? 'hazard-on' : ''}`} key={alert.id}><div className="hazard-top"><span className="alert-symbol"><AlertTriangle size={17} /></span><span className="alert-level">{alert.active ? alert.level : 'VEILLE'}</span></div><h3>{alert.title}</h3><p>{alert.detail}</p><button className="small-action" onClick={() => onToggleHazard(alert.id)}>{alert.active ? 'Accuser réception' : 'Simuler une alerte'}</button></article>)}</section>
    <p className="safety-footnote"><Shield size={13} /> Les mesures, alertes, itinéraires et commandes robot sont simulés. Aucune connexion matérielle ou appel de secours n’est effectué.</p>
  </>
}

function SituationPanel({ location, locationActual, phoneBattery, robotState, vigilanceStatus, readyCount, equipmentCount, onTabChange }) {
  const readyPercent = equipmentCount ? Math.round(readyCount / equipmentCount * 100) : 0
  const nextAction = vigilanceStatus === 'Critique' ? 'Ouvrir la procédure de vigilance' : readyCount < equipmentCount ? 'Terminer la vérification du paquetage' : 'Consulter les conditions avant le départ'
  return <section className="situation-panel"><div className="panel-heading"><div><p className="eyebrow">MISSION NAMIB · SYNTHÈSE</p><h3>Situation de l’explorateur</h3></div><span className="forecast-tag">SIMULATION</span></div><div className="situation-grid"><article className="situation-card"><MapPin size={17} /><small>POSITION GPS</small><strong>{location}</strong><span>{locationActual ? 'Position navigateur' : 'Repère camp · simulation'}</span></article><article className="situation-card"><Battery size={17} /><small>ÉNERGIE CAMP</small><strong>78%</strong><span>{phoneBattery ? `Terminal : ${phoneBattery.level}%${phoneBattery.charging ? ' · charge' : ''}` : 'Terminal : contrôle manuel requis'}</span></article><article className="situation-card"><Route size={17} /><small>ROBOT QRX16</small><strong>{robotState === 'En veille' ? 'Connecté · veille' : robotState}</strong><span>Batterie 74% · liaison simulée</span></article><article className={`situation-card vigilance-${vigilanceStatus === 'Critique' ? 'critical' : vigilanceStatus === 'À surveiller' ? 'watch' : 'stable'}`}><HeartPulse size={17} /><small>VIGILANCE</small><strong>{vigilanceStatus}</strong><span>Paramètres physiologiques simulés</span></article><article className="situation-card"><CheckCircle2 size={17} /><small>PROCHAIN DÉPART</small><strong>{readyCount}/{equipmentCount} vérifiés</strong><span>Paquetage · {readyPercent}% prêt</span></article></div><div className="next-action-row"><span><strong>À faire ensuite :</strong> {nextAction}</span><button className="small-action" onClick={() => onTabChange(vigilanceStatus === 'Critique' ? 'health' : readyCount < equipmentCount ? 'equipment' : 'cockpit')}>{vigilanceStatus === 'Critique' ? 'Vigilance' : readyCount < equipmentCount ? 'Vérifier' : 'Actualiser'}</button></div></section>
}

function MissionMap({ position, robotState }) {
  const elementRef = useRef(null)
  const mapRef = useRef(null)
  const explorerRef = useRef(null)
  const robotRef = useRef(null)
  const routeRef = useRef(null)
  const [tileError, setTileError] = useState(false)
  const camp = [namibPosition.latitude, namibPosition.longitude]
  const safeLanding = [namibPosition.latitude + 0.008, namibPosition.longitude + 0.006]

  useEffect(() => {
    if (!elementRef.current) return undefined
    const map = L.map(elementRef.current, { zoomControl: true, scrollWheelZoom: false }).setView(camp, 13)
    mapRef.current = map
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map)
    tiles.on('tileerror', () => setTileError(true))
    tiles.on('load', () => setTileError(false))
    L.circle(camp, { radius: 600, color: '#71886f', fillColor: '#93a68a', fillOpacity: 0.16, weight: 2 }).addTo(map).bindPopup('Périmètre de sécurité simulé · 600 m')
    L.marker(camp, { icon: L.divIcon({ className: 'mission-marker-wrap', html: '<span class="mission-map-marker camp-marker">BASE CAMP</span>', iconSize: [92, 26], iconAnchor: [46, 13] }), title: 'Base du camp' }).addTo(map).bindPopup('Base du camp · Namib')
    L.marker(safeLanding, { icon: L.divIcon({ className: 'mission-marker-wrap', html: '<span class="mission-map-marker landing-marker">HÉLISURFACE · REPÈRE DÉMO</span>', iconSize: [154, 26], iconAnchor: [77, 13] }), title: 'Hélisurface de démonstration' }).addTo(map).bindPopup('Hélisurface de repère · position fictive')
    explorerRef.current = L.marker([position.latitude, position.longitude], { icon: L.divIcon({ className: 'mission-marker-wrap', html: '<span class="mission-map-marker explorer-marker">EXPLORATEUR</span>', iconSize: [112, 26], iconAnchor: [56, 13] }), title: 'Position de l’explorateur' }).addTo(map)
    robotRef.current = L.marker(camp, { icon: L.divIcon({ className: 'mission-marker-wrap', html: '<span class="mission-map-marker robot-marker">QRX16</span>', iconSize: [70, 26], iconAnchor: [35, 13] }), title: 'Position simulée du rover' }).addTo(map)
    routeRef.current = L.polyline([camp, [position.latitude, position.longitude]], { color: '#bb7952', weight: 3, dashArray: '7 8', opacity: 0.9 }).addTo(map)
    window.setTimeout(() => map.invalidateSize(), 0)
    return () => { map.remove(); mapRef.current = null }
  }, [])

  useEffect(() => {
    if (!mapRef.current || !explorerRef.current || !robotRef.current || !routeRef.current) return
    const explorer = [position.latitude, position.longitude]
    const robot = robotState === 'Mission simulée'
      ? [position.latitude + 0.002, position.longitude + 0.002]
      : robotState === 'Retour au camp'
        ? [(position.latitude + namibPosition.latitude) / 2, (position.longitude + namibPosition.longitude) / 2]
        : camp
    explorerRef.current.setLatLng(explorer)
    robotRef.current.setLatLng(robot)
    routeRef.current.setLatLngs([camp, explorer, robot])
    mapRef.current.fitBounds(L.latLngBounds([camp, safeLanding, explorer, robot]), { padding: [24, 24], maxZoom: 13 })
  }, [position, robotState])

  return <div className="mission-map-shell"><div ref={elementRef} className="mission-map" role="application" aria-label="Carte interactive du camp, de l’explorateur et de son itinéraire" />{tileError && <p className="map-error" role="status">Fond cartographique indisponible. Vérifiez la connexion ; les repères restent visibles.</p>}</div>
}

function Metric({ icon: Icon, tone, label, value, unit, detail, trend }) { const down = trend.includes('−'); return <article className={`metric-card tone-${tone}`}><div className="metric-top"><span className="metric-icon"><Icon size={18} /></span><span className="metric-trend">{down ? <ArrowDownRight size={13} /> : <ArrowUpRight size={13} />}{trend}</span></div><p className="metric-label">{label}</p><div className="metric-value">{value}<small>{unit}</small></div><p className="metric-detail">{detail}</p></article> }

function TaskRow({ task, onToggle, compact = false }) { return <button className={`task-row ${task.done ? 'task-done' : ''} ${compact ? 'task-compact' : ''}`} onClick={() => onToggle(task.id)}><span className="task-checkbox">{task.done && <Check size={14} />}</span><span className="task-copy"><strong>{task.title}</strong><small>{task.time}{task.recurrence ? ` · ${task.recurrence}` : ''}</small></span><span className="task-state">{task.done ? 'TERMINÉ' : 'À FAIRE'}</span></button> }

function TasksPage({ tasks, onToggle, onAdd, completed, completion }) {
  const [title, setTitle] = useState('')
  const [recurrence, setRecurrence] = useState('Ponctuelle')
  function submit(event) { event.preventDefault(); if (!title.trim()) return; onAdd(title, recurrence); setTitle('') }
  return <><PageHeading eyebrow="ROUTINES & PROTOCOLES" title="Planification mission" description="Suivez les opérations récurrentes et ajoutez les tâches ponctuelles de la mission." /><section className="panel checklist-panel"><div className="checklist-summary"><div className="summary-icon"><CheckCircle2 size={21} /></div><div><strong>{completed} tâches terminées sur {tasks.length}</strong><span>Confirmez chaque étape après vérification.</span></div><b>{completion}%</b></div><div className="progress-track checklist-progress"><span style={{ width: `${completion}%` }} /></div><div className="task-list">{tasks.map((task) => <TaskRow key={task.id} task={task} onToggle={onToggle} />)}</div><form className="add-task-form" onSubmit={submit}><input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ajouter une tâche ou un protocole…" aria-label="Nouvelle tâche" /><select value={recurrence} onChange={(event) => setRecurrence(event.target.value)} aria-label="Récurrence"><option value="Ponctuelle">Ponctuelle</option><option value="Quotidienne">Chaque jour</option><option value="Avant chaque sortie">Avant chaque sortie</option></select><button className="small-action" type="submit">Ajouter</button></form><p className="panel-footnote">La liste est sauvegardée sur cet appareil. Une synchronisation avec l’équipe nécessite un service connecté.</p></section><div className="info-note"><AlertTriangle size={17} /><span>En mission réelle, suivez les procédures validées par votre équipe et vérifiez physiquement chaque équipement.</span></div></>
}

function EquipmentPage({ equipment, onToggle, readyCount, departureHours, setDepartureHours, onTabChange }) {
  return <><PageHeading eyebrow="SORTIE EXTRAVÉHICULAIRE" title="Préparer le départ" description="Vérifiez le matériel, son état de fonctionnement et les réserves adaptées à la durée prévue." action={<span className="equipment-count">{readyCount}/{equipment.length} prêts</span>} /><div className="departure-planner panel"><div><p className="eyebrow">DURÉE DE SORTIE</p><h3>Adapter le paquetage</h3><p>Le volume d’eau recommandé est estimé à 4 L par jour dans cette simulation.</p></div><label><span>Durée (jours)</span><input type="number" min="1" max="10" value={departureHours} onChange={(event) => setDepartureHours(Math.max(1, Number(event.target.value)))} /></label><strong className="water-target">Eau cible : {departureHours * 4} L</strong></div><div className="equipment-grid">{equipment.map(({ id, icon: Icon, name, detail, ready }) => <button className={`equipment-card ${ready ? 'equipment-ready' : 'equipment-check'}`} key={id} onClick={() => onToggle(id)} aria-pressed={ready}><span className="equipment-icon"><Icon size={21} /></span><span className="equipment-copy"><small>{ready ? 'VÉRIFIÉ' : 'À VÉRIFIER'}</small><strong>{name}</strong><span>{id === 'water' ? `${detail} · cible ${departureHours * 4} L` : detail}</span></span><span className="equipment-status">{ready ? <CheckCircle2 size={19} /> : <AlertTriangle size={19} />}</span></button>)}</div><section className="panel departure-panel"><div className="departure-icon"><Compass size={21} /></div><div><p className="eyebrow">AUTORISATION DE DÉPART</p><h3>{readyCount === equipment.length ? 'Liste vérifiée' : 'Départ à confirmer'}</h3><p>{readyCount === equipment.length ? 'Tous les éléments sont marqués prêts. Effectuez une dernière vérification physique.' : `${equipment.length - readyCount} élément(s) restent à vérifier avant le départ.`}</p></div><button className="small-action" onClick={() => onTabChange('tasks')}>Voir les protocoles</button></section><p className="safety-footnote"><Shield size={13} /> Statuts et recommandations de démonstration ; ils ne reflètent aucun matériel connecté.</p></>
}

function HealthPage({ vitals, setVitals, onEmergency, onAlert }) {
  const [testState, setTestState] = useState('ready')
  const [result, setResult] = useState(null)
  const [reactionAt, setReactionAt] = useState(0)
  const [monitoring, setMonitoring] = useState(false)
  const [lastCheck, setLastCheck] = useState('Aucun relevé envoyé')
  const [motionActive, setMotionActive] = useState(false)
  const [motionStatus, setMotionStatus] = useState('Capteur arrêté')
  const [motionCount, setMotionCount] = useState(0)
  const lastMotionAt = useRef(0)
  const reactionMs = result ?? vitals.reactionMs
  const critical = vitals.bodyTemp >= 39 || vitals.heartRate >= 120 || reactionMs >= 800
  const watch = !critical && (vitals.bodyTemp >= 38 || vitals.heartRate >= 100 || reactionMs >= 600)
  const status = critical ? 'Critique' : watch ? 'À surveiller' : 'Stable'
  const recommendation = critical
    ? 'Seuil de démonstration dépassé : interrompre la sortie, rejoindre un abri sûr et déclencher le protocole de mission validé.'
    : watch
      ? 'Ralentir, se reposer à l’ombre et refaire une mesure selon le protocole de l’équipe.'
      : 'Aucun seuil de démonstration dépassé. Continuer les contrôles planifiés.'

  useEffect(() => {
    if (!monitoring) return undefined
    const timer = window.setInterval(() => setLastCheck(`Contrôle simulé · ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`), 15000)
    return () => window.clearInterval(timer)
  }, [monitoring])

  useEffect(() => {
    if (!motionActive) return undefined
    function detectMovement(event) {
      const acceleration = event.acceleration || event.accelerationIncludingGravity
      if (!acceleration || acceleration.x == null || acceleration.y == null || acceleration.z == null) return
      const magnitude = Math.sqrt(acceleration.x ** 2 + acceleration.y ** 2 + acceleration.z ** 2)
      const movement = event.acceleration ? magnitude : Math.abs(magnitude - 9.81)
      const now = Date.now()
      if (movement > 1.4 && now - lastMotionAt.current > 500) {
        lastMotionAt.current = now
        setMotionCount((count) => count + 1)
        setMotionStatus(`Mouvement détecté · ${new Date(now).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`)
      }
    }
    window.addEventListener('devicemotion', detectMovement)
    return () => window.removeEventListener('devicemotion', detectMovement)
  }, [motionActive])

  useEffect(() => {
    if (critical) onAlert()
  }, [critical])

  useEffect(() => {
    if (testState !== 'waiting') return undefined
    const timer = window.setTimeout(() => { setReactionAt(performance.now()); setTestState('active') }, 1200 + Math.random() * 1800)
    return () => window.clearTimeout(timer)
  }, [testState])

  useEffect(() => {
    if (testState !== 'active') return undefined
    function record(event) {
      if (event.type === 'keydown' && event.repeat) return
      const elapsed = Math.round(performance.now() - reactionAt)
      setResult(elapsed)
      setVitals((current) => ({ ...current, reactionMs: elapsed }))
      setTestState('done')
    }
    window.addEventListener('keydown', record)
    return () => window.removeEventListener('keydown', record)
  }, [testState, reactionAt, setVitals])

  function reaction() {
    if (testState === 'ready' || testState === 'done') { setResult(null); setTestState('waiting') }
    else if (testState === 'active') {
      const elapsed = Math.round(performance.now() - reactionAt)
      setResult(elapsed)
      setVitals((current) => ({ ...current, reactionMs: elapsed }))
      setTestState('done')
    }
  }
  async function toggleMotionTracking() {
    if (motionActive) { setMotionActive(false); setMotionStatus('Capteur arrêté'); return }
    if (!window.isSecureContext || !window.DeviceMotionEvent) { setMotionStatus('Capteur de mouvement indisponible sur cet appareil ou cette connexion.'); return }
    try {
      const MotionEvent = window.DeviceMotionEvent
      if (typeof MotionEvent.requestPermission === 'function') {
        const permission = await MotionEvent.requestPermission()
        if (permission !== 'granted') { setMotionStatus('Accès au capteur refusé.'); return }
      }
      setMotionCount(0)
      setMotionStatus('Écoute locale active · mouvements estimés, pas des pas')
      setMotionActive(true)
    } catch { setMotionStatus('Le navigateur n’a pas autorisé le capteur.') }
  }
  const label = testState === 'active' ? 'APPUYEZ' : testState === 'waiting' ? 'ATTENDEZ' : testState === 'done' ? 'REFAIRE' : 'DÉMARRER'

  return <>
    <PageHeading eyebrow="TÉLÉ-ASSISTANCE · SIMULATION" title="Vigilance & santé" description="Ajustez les valeurs fictives pour visualiser les seuils et la procédure de mission. Aucun capteur médical n’est connecté." action={<span className="demo-badge"><span /> SIMULATION</span>} />
    <div className="health-grid">
      <article className="panel health-card"><span className="health-icon pulse"><HeartPulse size={19} /></span><p className="metric-label">FRÉQUENCE CARDIAQUE · SIMULÉE</p><div className="health-reading">{vitals.heartRate} <small>bpm</small></div><label className="vital-input">Valeur de démonstration<input type="number" min="40" max="200" value={vitals.heartRate} onChange={(event) => setVitals((current) => ({ ...current, heartRate: Number(event.target.value) }))} /></label><div className="mini-chart"><svg viewBox="0 0 300 48" preserveAspectRatio="none" aria-label="Courbe simulée"><path d="M0 26h34l8-2 8 3 8-1 8-20 8 36 8-18 8 3h37l8-1 8 2 8-1 8-22 8 40 8-18 8 2h36l9-2 9 2 8-1 8-18 8 34 8-16 8 2h20" /></svg></div></article>
      <article className="panel health-card"><span className="health-icon temperature"><Thermometer size={19} /></span><p className="metric-label">TEMPÉRATURE CORPORELLE · SIMULÉE</p><div className="health-reading">{Number(vitals.bodyTemp).toFixed(1)}° <small>C</small></div><label className="vital-input">Valeur de démonstration<input type="number" min="35" max="43" step="0.1" value={vitals.bodyTemp} onChange={(event) => setVitals((current) => ({ ...current, bodyTemp: Number(event.target.value) }))} /></label><div className="health-range"><span>35°</span><i><b /></i><span>43°</span></div></article>
    </div>
    <section className={`vital-alert ${critical ? 'vital-critical' : watch ? 'vital-watch' : 'vital-stable'}`}><div><p className="eyebrow">ÉVALUATION AUTOMATIQUE · DÉMO</p><h2>{status}</h2><p>{recommendation}</p>{reactionMs != null && <small>Dernier test de réaction : {reactionMs} ms</small>}</div><button className="small-action" onClick={onEmergency}>{critical ? 'Ouvrir la procédure d’urgence' : 'Voir le plan de sécurité'}</button></section>
    <section className="reaction-panel"><div className="reaction-copy"><p className="eyebrow">PROTOCOLE INTERACTIF</p><h2>Test de temps de réaction</h2><p>Lancez le test, attendez que le bouton s’allume, puis appuyez. Le résultat alimente le statut de démonstration.</p>{reactionMs != null && <span className="reaction-result">Temps de réaction : <strong>{reactionMs} ms</strong> · résultat fictif</span>}</div><button className={`reaction-button reaction-${testState}`} onClick={reaction} aria-label="Démarrer ou effectuer le test de réaction">{label}</button></section>
    <section className="panel monitoring-panel activity-panel"><div><p className="eyebrow">ACTIVITÉ · CAPTEUR APPAREIL</p><h3>Suivi des mouvements</h3><p>{motionStatus} · {motionCount} mouvements estimés. Les mesures restent sur cet appareil.</p></div><button className={`small-action ${motionActive ? 'monitoring-on' : ''}`} onClick={toggleMotionTracking}>{motionActive ? 'Arrêter le suivi' : 'Autoriser le capteur'}</button></section>
    <section className="panel monitoring-panel"><div><p className="eyebrow">TRANSMISSION AU QG</p><h3>Suivi périodique</h3><p>{monitoring ? `Check-in local simulé · ${lastCheck}` : 'Démarrez un check-in de démonstration toutes les 15 secondes.'}</p></div><button className={`small-action ${monitoring ? 'monitoring-on' : ''}`} onClick={() => { setMonitoring((value) => !value); setLastCheck('Contrôle simulé · maintenant') }}>{monitoring ? 'Arrêter le suivi' : 'Démarrer le suivi'}</button></section>
    <div className="info-note"><Shield size={17} /><span>Ces seuils sont illustratifs, pas médicaux. Les check-ins restent sur cet écran : aucune donnée de santé n’est envoyée au QG.</span></div>
  </>
}
function EmergencyModal({ onClose, location, onStartReturn }) {
  useEffect(() => {
    function onKeyDown(event) { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="emergency-modal" role="dialog" aria-modal="true" aria-labelledby="emergency-title"><button className="modal-close" onClick={onClose} aria-label="Fermer"><X size={19} /></button><span className="modal-siren"><Siren size={25} /></span><p className="eyebrow">PROCEDURE DE DEMONSTRATION</p><h2 id="emergency-title">Situation a verifier</h2><p className="modal-copy">Cette procedure est un rappel d’interface, pas un service de secours. Appliquez d’abord le protocole valide de votre equipe.</p><ol className="emergency-steps"><li>Interrompre la sortie et rejoindre un endroit protege.</li><li>Verifier la position GPS et l’etat de l’explorateur.</li><li>Contacter le QG avec la radio ou la balise de detresse.</li><li>Demander le retour du QRX16 si le scenario le permet.</li></ol><div className="modal-location"><MapPin size={16} /><span><small>POSITION AFFICHÉE</small><strong>{location}</strong></span></div><div className="emergency-actions"><button className="modal-confirm" onClick={() => { onStartReturn(); onClose() }}>Simuler le retour du QRX16</button><button className="small-action" onClick={onClose}>Fermer</button></div><p className="emergency-note">Aucun message n’est envoyé et aucun secours n’est contacté.</p></section></div>
}
function LocationSharingModal({ onCancel, onConfirm }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel() }}><section className="emergency-modal" role="dialog" aria-modal="true" aria-labelledby="location-share-title"><button className="modal-close" onClick={onCancel} aria-label="Fermer"><X size={19} /></button><span className="modal-siren"><MapPin size={22} /></span><p className="eyebrow">POSITION GPS</p><h2 id="location-share-title">Afficher ma position sur la carte ?</h2><p className="modal-copy">Le navigateur demandera l’accès GPS. Pour charger la carte et la météo autour de votre position, l’application enverra aussi les coordonnées à OpenStreetMap (tuiles de carte) et Open-Meteo (prévisions). Vous pouvez annuler.</p><div className="emergency-actions"><button className="modal-confirm" onClick={onConfirm}>Continuer et demander le GPS</button><button className="small-action" onClick={onCancel}>Annuler</button></div></section></div>
}

export default App
