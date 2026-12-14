/**
 * SANKET.AI 3D Co-Pilot Client
 * Streams responses from /api/chat (Groq openai/gpt-oss-120b),
 * animates 3D scene energy while reasoning, and executes [NAV:...] camera flights.
 */

const NAV_REGEX = /\[NAV:([a-z]+)(?::([a-z0-9]+))?\]/i;

function renderSafeFormattedText(container, text) {
  container.innerHTML = '';
  const lines = text.split('\n');

  lines.forEach((line, lineIdx) => {
    const trimmed = line.trim();
    if (!trimmed && lineIdx > 0) {
      container.appendChild(document.createElement('br'));
      return;
    }

    // Parse **bold** and `code` segments safely via text nodes
    const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    tokens.forEach((tok) => {
      if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
        const strong = document.createElement('strong');
        strong.textContent = tok.slice(2, -2);
        container.appendChild(strong);
      } else if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
        const code = document.createElement('code');
        code.textContent = tok.slice(1, -1);
        container.appendChild(code);
      } else if (tok) {
        container.appendChild(document.createTextNode(tok));
      }
    });

    if (lineIdx < lines.length - 1) {
      container.appendChild(document.createElement('br'));
    }
  });
}

export function initAICopilot({ scene, lenis, orb }) {
  const launcher = document.getElementById('ai-launcher');
  const heroTrigger = document.getElementById('hero-ai-btn');
  const drawer = document.getElementById('ai-drawer');
  const closeBtn = document.getElementById('ai-close');
  const messagesEl = document.getElementById('ai-messages');
  const form = document.getElementById('ai-form');
  const input = document.getElementById('ai-input');
  const sendBtn = document.getElementById('ai-send');

  if (!drawer || !messagesEl || !form || !input || !sendBtn) return;

  const history = [];
  let isStreaming = false;

  const flyToDirective = (section, arg) => {
    const targetEl = document.getElementById(section === 'about' ? 'about' : section);
    if (targetEl) {
      if (lenis) {
        lenis.scrollTo(targetEl, { duration: 1.5 });
      } else {
        targetEl.scrollIntoView({ behavior: 'smooth' });
      }
    }

    if (section === 'projects' && arg !== undefined) {
      const idx = Number(arg);
      if (!Number.isNaN(idx)) {
        scene.focusProject(idx);
      }
    }

    if (section === 'apps' && arg !== undefined) {
      const idx = Number(arg);
      if (!Number.isNaN(idx)) {
        scene.focusApp(idx);
        const appCard = document.querySelector(`.app-card[data-app-idx="${idx}"]`);
        if (appCard) {
          if (lenis) lenis.scrollTo(appCard, { duration: 1.5, offset: -90 });
          else appCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    }

    if (section === 'skills' && arg) {
      const chip = document.querySelector(`[data-skill-filter="${arg}"]`);
      if (chip) chip.click();
      else scene.setSkillFilter(arg);
    }

    return { section, arg };
  };

  const appendMessage = (role, initialText = '') => {
    const bubble = document.createElement('div');
    bubble.className = `ai-msg ai-msg-${role}`;
    const body = document.createElement('div');
    body.className = 'ai-msg-body';
    renderSafeFormattedText(body, initialText);
    bubble.appendChild(body);
    messagesEl.appendChild(bubble);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return { bubble, body };
  };

  const openDrawer = () => {
    drawer.hidden = false;
    orb?.setOpen(true);
    requestAnimationFrame(() => {
      drawer.classList.add('is-open');
      input.focus();
    });
  };

  const closeDrawer = () => {
    drawer.classList.remove('is-open');
    orb?.setOpen(false);
    setTimeout(() => {
      if (!drawer.classList.contains('is-open')) {
        drawer.hidden = true;
      }
    }, 240);
  };

  launcher?.addEventListener('click', () => {
    if (drawer.classList.contains('is-open')) closeDrawer();
    else openDrawer();
  });
  heroTrigger?.addEventListener('click', openDrawer);
  closeBtn?.addEventListener('click', closeDrawer);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
      closeDrawer();
      launcher?.focus();
    }
  });

  const sendPrompt = async (promptText) => {
    const text = promptText.trim();
    if (!text || isStreaming) return;

    isStreaming = true;
    sendBtn.disabled = true;
    input.value = '';
    scene.setAIThinking(true);
    orb?.setThinking(true);

    appendMessage('user', text);
    history.push({ role: 'user', content: text });

    const { bubble, body } = appendMessage('assistant', 'Thinking...');
    let rawReply = '';

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: history.slice(-8),
          stream: true,
        }),
      });

      if (!response.ok || !response.body) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Request failed (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          if (payload === '[DONE]') continue;

          try {
            const parsed = JSON.parse(payload);
            const delta = parsed?.choices?.[0]?.delta?.content;
            if (typeof delta === 'string') {
              rawReply += delta;
              const display = rawReply.replace(NAV_REGEX, '').trimEnd();
              renderSafeFormattedText(body, display || '...');
              messagesEl.scrollTop = messagesEl.scrollHeight;
            }
          } catch {
            // Ignore partial JSON lines
          }
        }
      }

      const navMatch = rawReply.match(NAV_REGEX);
      const cleanReply = rawReply.replace(NAV_REGEX, '').trim();
      renderSafeFormattedText(body, cleanReply || 'Ready to answer any questions about Sanket.');

      if (navMatch) {
        const [, section, arg] = navMatch;
        flyToDirective(section.toLowerCase(), arg?.toLowerCase());
        const navBadge = document.createElement('div');
        navBadge.className = 'ai-nav-pill';
        navBadge.textContent = `3D Camera → ${section.toUpperCase()}${arg !== undefined ? ` #${arg}` : ''}`;
        bubble.appendChild(navBadge);
      }

      history.push({ role: 'assistant', content: cleanReply });
    } catch (err) {
      renderSafeFormattedText(body, `AI connection error: ${err?.message || 'Unable to reach AI assistant.'}`);
    } finally {
      isStreaming = false;
      sendBtn.disabled = false;
      scene.setAIThinking(false);
      orb?.setThinking(false);
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    sendPrompt(input.value);
  });

  drawer.querySelectorAll('[data-ai-prompt]').forEach((chip) => {
    chip.addEventListener('click', () => {
      sendPrompt(chip.getAttribute('data-ai-prompt') || '');
    });
  });
}
