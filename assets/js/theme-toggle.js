/**
 * Theme — POS always runs in light mode.
 * Dark theme has been removed. This file clears any previously saved
 * dark-theme preference so returning users get the light theme.
 */
(function () {
  'use strict';
  // Remove any old dark-theme preference from storage
  try{localStorage.removeItem('pos-theme')}catch{}
  // Always enforce light attribute
  document.documentElement.setAttribute('data-theme', 'light');
})();
