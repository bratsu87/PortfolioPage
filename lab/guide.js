/* The guide lives outside #content so dashboard redraws keep the same controls. */
(() => {
  const tours = {
    'Recruiter overview': ['overview','secureops','architecture'],
    'Technical walkthrough': ['inventory','topology','monitoring','automation'],
    'Incident challenge': ['secureops','automation']
  };
  const panel = document.createElement('aside');
  panel.className = 'guide';
  panel.setAttribute('aria-label','Lab guide');
  panel.innerHTML = `<div class="guide-head"><strong>Lab guide</strong><button class="quiet" data-end>Exit ×</button></div>
    <div class="guide-options"></div><div class="guide-step">
    <p aria-live="polite"></p><div class="guide-buttons">
    <button class="quiet" data-prev>Back</button><button class="quiet" data-show>Show me</button>
    <button class="quiet" data-choose>Tours</button><button class="btn primary" data-next>Next</button></div></div>`;
  panel.hidden = true;
  $('#content').before(panel);
  const find = selector => panel.querySelector(selector);
  let tour, index = 0, target, origin;
  function clear() {
    target?.classList.remove('guided');
    target = null;
  }
  function describe() {
    if (!tour || panel.hidden) return;
    clear();
    const steps = tours[tour];
    if (steps.includes(page)) index = steps.indexOf(page);
    const prompts = {
      overview:['.hero', 'I built this lab to show how I investigate an alert. Next, see how I turn a signal into a service ticket.'],
      inventory:['#asset-search','Search for a service or open an asset to see its host and role.'],
      topology:[explorer.failed?'#clear-failure':'#simulate-failure',explorer.failed?'Check the affected services, then clear the simulation.':'Choose a node and simulate a failure to see what depends on it.'],
      monitoring:[fresh()?'#sample-range':'#refresh',fresh()?'Move the observation slider to compare latency across the two workloads.':'No fresh samples. Retry here or continue to the simulated workflow.'],
      automation:['#run-auto',['Start the simulated audit. No command leaves your browser.','Review the audit before previewing the change.','Check the proposed scope before proceeding.','Verify recovery against the evidence.','Recovery verified. The simulated ticket is closed.'][state.automation]],
      architecture:['.reading','See which parts of the lab I built with live data and which actions are simulated.'],
      secureops:[state.stage===4?'#export':state.stage===1&&!state.diagnosis?'.challenge':'#advance',
        state.stage===1&&state.diagnosis?'Read the feedback on your diagnosis, then review the case.':[
        'Select a scenario and open a simulated ticket.','Compare the evidence and pick a diagnosis in the analyst challenge.','Compare your diagnosis with the assessment.','Review the proposed change before verifying recovery.','The simulation is resolved. Review or export your evidence.'][state.stage]],
      intelligence:['#kev-search','Search the public catalog by vendor or product.']
    };
    const [selector, message] = prompts[page];
    target = document.querySelector('#content '+selector);
    target?.classList.add('guided');
    find('[data-show]').hidden = !target;
    find('strong').textContent = steps.includes(page) ? tour+' · '+(index+1)+'/'+steps.length : 'Exploring freely';
    find('p').textContent = message;
    find('[data-prev]').disabled = !index;
    find('[data-next]').textContent = !steps.includes(page)?'Resume':index===steps.length-1?'Finish':'Next';
  }
  function move(i) {
    if (i >= tours[tour].length) return exit();
    index = i;
    find('.guide-options').hidden = true;
    find('.guide-step').hidden = false;
    const dest = tours[tour][i];
    if (dest !== page) location.hash = dest;
    else {describe();find('[data-end]').focus();}
  }
  function choose() {
    clear();
    tour = null;
    panel.hidden = false;
    find('strong').textContent = 'Choose your tour';
    find('.guide-options').hidden = false;
    find('.guide-step').hidden = true;
    find('.guide-options button').focus();
  }
  function exit() {
    clear();
    panel.hidden = true;
    tour = null;
    (origin?.isConnected?origin:$('#guide-open')).focus({preventScroll:true});
  }
  for (const name of Object.keys(tours)) {
    const b = document.createElement('button');
    b.className = 'btn';
    b.textContent = name;
    b.onclick = () => {tour = name;move(0);};
    find('.guide-options').append(b);
  }
  find('[data-show]').onclick = () => {
    if (!target) return;
    if (target.tabIndex < 0) target.tabIndex = -1;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'center'});
  };
  find('[data-end]').onclick = exit;
  find('[data-choose]').onclick = choose;
  find('[data-prev]').onclick = () => move(index-1);
  find('[data-next]').onclick = () => move(index+Number(tours[tour].includes(page)));
  document.addEventListener('lab-render', describe);
  document.addEventListener('click', e => {
    const button = e.target.closest('#guide-open,[data-start-guide]');
    if (button) {origin=button;choose();}
  });
  document.addEventListener('keydown', e => {
    if (e.key==='Escape' && !panel.hidden && !e.defaultPrevented && !document.querySelector('dialog[open]')) exit();
  });
})();
if (location.hash === '#guide') {
  history.replaceState(null, '', '#overview');
  $('#guide-open').click();
}
