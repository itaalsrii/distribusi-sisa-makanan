import React from 'react';
import Icon from './Icons';
import './StatCard.css';

export default function StatCard({ icon, label, value, color }) {
  return (
    <div className="stat-card">
      <div className="stat-icon" style={{ color, background: `${color}26`, borderColor: `${color}55` }}>
        <Icon name={icon} size={28} />
      </div>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
      </div>
    </div>
  );
}