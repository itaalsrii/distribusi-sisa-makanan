import React from 'react';
import './WelcomeHero.css';

export default function WelcomeHero({ namaMitra, onBagikan }) {
  return (
    <section className="welcome-hero">
      <div className="welcome-hero-text">
        <h1>Halo, {namaMitra}!</h1>
        <p>Ayo bagikan makanan layak konsumsi hari ini.</p>
      </div>
      <button type="button" className="welcome-hero-btn" onClick={onBagikan}>
        Bagikan Makanan
      </button>
    </section>
  );
}