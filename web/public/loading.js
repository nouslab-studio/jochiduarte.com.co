// A plain script, not a module: it has to run before anything is drawn. The home takes the class away when all the
// drawings of the scene have arrived. Without scripts there is no class, and so no veil.
document.documentElement.classList.add('loading');
