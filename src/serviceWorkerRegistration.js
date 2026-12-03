const serviceWorkerRegistration = {
  register() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/service-worker.js')
          .then((registration) => {
            console.log(
              'FinalRetail Service Worker Registered:',
              registration.scope
            );
          })
          .catch((error) => {
            console.error(
              'Service Worker Registration Failed:',
              error
            );
          });
      });
    }
  }
};

export default serviceWorkerRegistration;