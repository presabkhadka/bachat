module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Bundles drizzle/*.sql migrations as strings.
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
