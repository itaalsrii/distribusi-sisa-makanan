import React from 'react';
import './PanduanKelayakan.css';

const panduan = [
  'Makanan masih layak konsumsi dan tidak basi.',
  'Kemasan bersih, rapi, dan tertutup rapat.',
  'Belum melewati batas waktu pengambilan.',
  'Tidak berbau aneh atau berubah rasa.'
];

export default function PanduanKelayakan() {
  return (
    <section className="panduan-panel">
      <h2>Panduan Kelayakan</h2>
      <ul>
        {panduan.map((teks) => (
          <li key={teks}><span>✓</span>{teks}</li>
        ))}
      </ul>
    </section>
  );
}