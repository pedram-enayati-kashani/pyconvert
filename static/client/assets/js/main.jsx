import '../css/app.css';
import videojs from 'video.js';
import 'video.js/dist/video-js.css';

window.videojs = videojs;
console.log('Vite + Tailwind CSS is ready.');

document.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('react-app-root');

  if (container) {
    Promise.all([
      import('react'),
      import('react-dom/client'),
      import('../../reacts/App.jsx')
    ]).then(([React, ReactDOM, AppModule]) => {
      const App = AppModule.default;
      const root = ReactDOM.createRoot(container);
      root.render(
        React.createElement(React.StrictMode, null,
          React.createElement(App)
        )
      );
      console.log('✅ React rendered successfully!');
    }).catch(err => console.error("Error loading React:", err));
  }
});