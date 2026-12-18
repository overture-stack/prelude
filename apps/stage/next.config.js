const path = require('path');
const { patchWebpackConfig: patchForGlobalCSS } = require('next-global-css');

/** @type {import('next').NextConfig} */
module.exports = {
	// lectern-ui ships untranspiled ESM; replaces the next-transpile-modules plugin
	transpilePackages: ['@overture-stack/lectern-ui'],
	typescript: {
		ignoreBuildErrors: true,
	},
	webpack: (config, options) => {
		if (options.isServer) {
			config.externals = ['react', ...config.externals];
		} else {
			if (options.dev) {
				const ForkTsCheckerWebpackPlugin = require('fork-ts-checker-webpack-plugin');
				const ExtraWatchWebpackPlugin = require('extra-watch-webpack-plugin');
				config.plugins.push(new ForkTsCheckerWebpackPlugin());
				config.plugins.push(
					new ExtraWatchWebpackPlugin({
						dirs: [path.resolve(__dirname, '.', 'node_modules', 'react')],
					}),
				);
			}
		}

		config.resolve.alias['@emotion/react'] = path.resolve(__dirname, '.', 'node_modules', '@emotion/react');
		config.resolve.alias['react'] = path.resolve(__dirname, '.', 'node_modules', 'react');

		// Add aliases for lectern-ui internal paths to bypass exports field restrictions
		config.resolve.alias['@overture-stack/lectern-ui/dist'] = path.resolve(
			__dirname,
			'.',
			'node_modules',
			'@overture-stack/lectern-ui',
			'dist',
		);

		// Skip babel transformation for mermaid to avoid class static block issues
		config.module.rules = config.module.rules.map(rule => {
			if (rule.test && rule.test.test && rule.test.test('test.js')) {
				// This is likely the babel-loader rule
				if (rule.exclude) {
					rule.exclude = [rule.exclude, /node_modules\/mermaid/];
				} else {
					rule.exclude = /node_modules\/mermaid/;
				}
			}
			return rule;
		});

		// Minification stays on: it was turned off for Next.js 12, whose Terser could not parse
		// mermaid's class static blocks; Next.js 15 minifies with SWC, which can.

		// lectern-ui imports CSS from inside node_modules, which Next.js rejects without this patch
		return patchForGlobalCSS(config, options);
	},
	publicRuntimeConfig: {
		NEXT_PUBLIC_ADMIN_EMAIL: process.env.NEXT_PUBLIC_ADMIN_EMAIL,
		NEXT_PUBLIC_APP_COMMIT: process.env.APP_COMMIT,
		NEXT_PUBLIC_APP_VERSION: process.env.APP_VERSION,

		// Arranger base
		NEXT_PUBLIC_ARRANGER_API: process.env.NEXT_PUBLIC_ARRANGER_API,

		// DATATABLE_1
		NEXT_PUBLIC_ARRANGER_DATATABLE_1_API: process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_1_API,
		NEXT_PUBLIC_ARRANGER_DATATABLE_1_DOCUMENT_TYPE: process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_1_DOCUMENT_TYPE,
		NEXT_PUBLIC_ARRANGER_DATATABLE_1_INDEX: process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_1_INDEX,
		NEXT_PUBLIC_ARRANGER_DATATABLE_1_CARDINALITY_PRECISION_THRESHOLD:
			process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_1_CARDINALITY_PRECISION_THRESHOLD || 3000,
		NEXT_PUBLIC_ARRANGER_DATATABLE_1_MANIFEST_COLUMNS:
			process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_1_MANIFEST_COLUMNS || '',
		NEXT_PUBLIC_ARRANGER_DATATABLE_1_MAX_BUCKET_COUNTS:
			process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_1_MAX_BUCKET_COUNTS || 1000,
		NEXT_PUBLIC_ENABLE_DATATABLE_1_QUICKSEARCH: process.env.NEXT_PUBLIC_ENABLE_DATATABLE_1_QUICKSEARCH,
		NEXT_PUBLIC_DATATABLE_1_EXPORT_ROW_ID_FIELD: process.env.NEXT_PUBLIC_DATATABLE_1_EXPORT_ROW_ID_FIELD,

		// DATATABLE_2
		NEXT_PUBLIC_ARRANGER_DATATABLE_2_API: process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_2_API,
		NEXT_PUBLIC_ARRANGER_DATATABLE_2_DOCUMENT_TYPE: process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_2_DOCUMENT_TYPE,
		NEXT_PUBLIC_ARRANGER_DATATABLE_2_INDEX: process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_2_INDEX,
		NEXT_PUBLIC_ARRANGER_DATATABLE_2_CARDINALITY_PRECISION_THRESHOLD:
			process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_2_CARDINALITY_PRECISION_THRESHOLD || 3000,
		NEXT_PUBLIC_ARRANGER_DATATABLE_2_MANIFEST_COLUMNS:
			process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_2_MANIFEST_COLUMNS || '',
		NEXT_PUBLIC_ARRANGER_DATATABLE_2_MAX_BUCKET_COUNTS:
			process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_2_MAX_BUCKET_COUNTS || 1000,
		NEXT_PUBLIC_ENABLE_DATATABLE_2_QUICKSEARCH: process.env.NEXT_PUBLIC_ENABLE_DATATABLE_2_QUICKSEARCH,
		NEXT_PUBLIC_DATATABLE_2_EXPORT_ROW_ID_FIELD: process.env.NEXT_PUBLIC_DATATABLE_2_EXPORT_ROW_ID_FIELD,

		// DATATABLE_3
		NEXT_PUBLIC_ARRANGER_DATATABLE_3_API: process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_3_API,
		NEXT_PUBLIC_ARRANGER_DATATABLE_3_DOCUMENT_TYPE: process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_3_DOCUMENT_TYPE,
		NEXT_PUBLIC_ARRANGER_DATATABLE_3_INDEX: process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_3_INDEX,
		NEXT_PUBLIC_ARRANGER_DATATABLE_3_CARDINALITY_PRECISION_THRESHOLD:
			process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_3_CARDINALITY_PRECISION_THRESHOLD || 3000,
		NEXT_PUBLIC_ARRANGER_DATATABLE_3_MANIFEST_COLUMNS:
			process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_3_MANIFEST_COLUMNS || '',
		NEXT_PUBLIC_ARRANGER_DATATABLE_3_MAX_BUCKET_COUNTS:
			process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_3_MAX_BUCKET_COUNTS || 1000,
		NEXT_PUBLIC_ENABLE_DATATABLE_3_QUICKSEARCH: process.env.NEXT_PUBLIC_ENABLE_DATATABLE_3_QUICKSEARCH,
		NEXT_PUBLIC_DATATABLE_3_EXPORT_ROW_ID_FIELD: process.env.NEXT_PUBLIC_DATATABLE_3_EXPORT_ROW_ID_FIELD,

		// DATATABLE_4
		NEXT_PUBLIC_ARRANGER_DATATABLE_4_API: process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_4_API,
		NEXT_PUBLIC_ARRANGER_DATATABLE_4_DOCUMENT_TYPE: process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_4_DOCUMENT_TYPE,
		NEXT_PUBLIC_ARRANGER_DATATABLE_4_INDEX: process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_4_INDEX,
		NEXT_PUBLIC_ARRANGER_DATATABLE_4_CARDINALITY_PRECISION_THRESHOLD:
			process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_4_CARDINALITY_PRECISION_THRESHOLD || 3000,
		NEXT_PUBLIC_ARRANGER_DATATABLE_4_MANIFEST_COLUMNS:
			process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_4_MANIFEST_COLUMNS || '',
		NEXT_PUBLIC_ARRANGER_DATATABLE_4_MAX_BUCKET_COUNTS:
			process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_4_MAX_BUCKET_COUNTS || 1000,
		NEXT_PUBLIC_ENABLE_DATATABLE_4_QUICKSEARCH: process.env.NEXT_PUBLIC_ENABLE_DATATABLE_4_QUICKSEARCH,
		NEXT_PUBLIC_DATATABLE_4_EXPORT_ROW_ID_FIELD: process.env.NEXT_PUBLIC_DATATABLE_4_EXPORT_ROW_ID_FIELD,

		// DATATABLE_5
		NEXT_PUBLIC_ARRANGER_DATATABLE_5_API: process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_5_API,
		NEXT_PUBLIC_ARRANGER_DATATABLE_5_DOCUMENT_TYPE: process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_5_DOCUMENT_TYPE,
		NEXT_PUBLIC_ARRANGER_DATATABLE_5_INDEX: process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_5_INDEX,
		NEXT_PUBLIC_ARRANGER_DATATABLE_5_CARDINALITY_PRECISION_THRESHOLD:
			process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_5_CARDINALITY_PRECISION_THRESHOLD || 3000,
		NEXT_PUBLIC_ARRANGER_DATATABLE_5_MANIFEST_COLUMNS:
			process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_5_MANIFEST_COLUMNS || '',
		NEXT_PUBLIC_ARRANGER_DATATABLE_5_MAX_BUCKET_COUNTS:
			process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_5_MAX_BUCKET_COUNTS || 1000,
		NEXT_PUBLIC_ENABLE_DATATABLE_5_QUICKSEARCH: process.env.NEXT_PUBLIC_ENABLE_DATATABLE_5_QUICKSEARCH,
		NEXT_PUBLIC_DATATABLE_5_EXPORT_ROW_ID_FIELD: process.env.NEXT_PUBLIC_DATATABLE_5_EXPORT_ROW_ID_FIELD,

		// DATATABLE_6
		NEXT_PUBLIC_ARRANGER_DATATABLE_6_API: process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_6_API,
		NEXT_PUBLIC_ARRANGER_DATATABLE_6_DOCUMENT_TYPE: process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_6_DOCUMENT_TYPE,
		NEXT_PUBLIC_ARRANGER_DATATABLE_6_INDEX: process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_6_INDEX,
		NEXT_PUBLIC_ARRANGER_DATATABLE_6_CARDINALITY_PRECISION_THRESHOLD:
			process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_6_CARDINALITY_PRECISION_THRESHOLD || 3000,
		NEXT_PUBLIC_ARRANGER_DATATABLE_6_MANIFEST_COLUMNS:
			process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_6_MANIFEST_COLUMNS || '',
		NEXT_PUBLIC_ARRANGER_DATATABLE_6_MAX_BUCKET_COUNTS:
			process.env.NEXT_PUBLIC_ARRANGER_DATATABLE_6_MAX_BUCKET_COUNTS || 1000,
		NEXT_PUBLIC_ENABLE_DATATABLE_6_QUICKSEARCH: process.env.NEXT_PUBLIC_ENABLE_DATATABLE_6_QUICKSEARCH,
		NEXT_PUBLIC_DATATABLE_6_EXPORT_ROW_ID_FIELD: process.env.NEXT_PUBLIC_DATATABLE_6_EXPORT_ROW_ID_FIELD,

		// Song
		NEXT_PUBLIC_SONG_API: process.env.NEXT_PUBLIC_SONG_API || 'http://localhost:8080',
		NEXT_PUBLIC_LYRIC_API: process.env.NEXT_PUBLIC_LYRIC_API || 'http://localhost:3030',
		NEXT_PUBLIC_LECTERN_API: process.env.NEXT_PUBLIC_LECTERN_API || 'http://localhost:3031',
		NEXT_PUBLIC_SCORE_API: process.env.NEXT_PUBLIC_SCORE_API || 'http://localhost:8087',

		// Auth & Keycloak
		NEXT_PUBLIC_AUTH_PROVIDER: process.env.NEXT_PUBLIC_AUTH_PROVIDER || 'keycloak',
		NEXT_PUBLIC_KEYCLOAK_HOST: process.env.NEXT_PUBLIC_KEYCLOAK_HOST || 'http://keycloak:8080',
		NEXT_PUBLIC_KEYCLOAK_REALM: process.env.NEXT_PUBLIC_KEYCLOAK_REALM || 'myrealm',
		NEXT_PUBLIC_KEYCLOAK_CLIENT_ID: process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID || 'webclient',
		NEXT_PUBLIC_KEYCLOAK_PERMISSION_AUDIENCE: process.env.NEXT_PUBLIC_KEYCLOAK_PERMISSION_AUDIENCE || 'dms',

		// using ASSET_PREFIX for the public runtime BASE_PATH because basePath in the top level config was not working
		// with the dms reverse proxy setup
		NEXT_PUBLIC_BASE_PATH: process.env.ASSET_PREFIX,
		NEXT_PUBLIC_DEBUG: process.env.NEXT_PUBLIC_DEBUG,
		NEXT_PUBLIC_LAB_NAME: process.env.NEXT_PUBLIC_LAB_NAME,
		NEXT_PUBLIC_LOGO_FILENAME: process.env.NEXT_PUBLIC_LOGO_FILENAME,
		NEXT_PUBLIC_SSO_PROVIDERS: process.env.NEXT_PUBLIC_SSO_PROVIDERS,
		NEXT_PUBLIC_UI_VERSION: process.env.npm_package_version,
		NEXT_PUBLIC_ENABLE_REGISTRATION: process.env.NEXT_PUBLIC_ENABLE_REGISTRATION,

		// Banner related configs
		NEXT_PUBLIC_SYSTEM_ALERTS: process.env.NEXT_PUBLIC_SYSTEM_ALERTS,
		NEXT_PUBLIC_DISABLE_WELCOME_BANNER: process.env.NEXT_PUBLIC_DISABLE_WELCOME_BANNER,

		// MOLECULAR
		NEXT_PUBLIC_ARRANGER_MOLECULAR_DATA_API: process.env.NEXT_PUBLIC_ARRANGER_MOLECULAR_DATA_API,
		NEXT_PUBLIC_ARRANGER_MOLECULAR_DATA_DOCUMENT_TYPE: process.env.NEXT_PUBLIC_ARRANGER_MOLECULAR_DATA_DOCUMENT_TYPE,
		NEXT_PUBLIC_ARRANGER_MOLECULAR_DATA_INDEX: process.env.NEXT_PUBLIC_ARRANGER_MOLECULAR_DATA_INDEX,
		NEXT_PUBLIC_ARRANGER_MOLECULAR_DATA_CARDINALITY_PRECISION_THRESHOLD:
			process.env.NEXT_PUBLIC_ARRANGER_MOLECULAR_DATA_CARDINALITY_PRECISION_THRESHOLD || 3000,
		NEXT_PUBLIC_ARRANGER_MANIFEST_COLUMNS: process.env.NEXT_PUBLIC_ARRANGER_MANIFEST_COLUMNS || '',
		NEXT_PUBLIC_ARRANGER_MOLECULAR_DATA_MAX_BUCKET_COUNTS:
			process.env.NEXT_PUBLIC_ARRANGER_MOLECULAR_DATA_MAX_BUCKET_COUNTS || 1000,
		NEXT_PUBLIC_ENABLE_MOLECULAR_QUICKSEARCH: process.env.NEXT_PUBLIC_ENABLE_MOLECULAR_QUICKSEARCH,
	},
	assetPrefix: process.env.ASSET_PREFIX || '',
	async headers() {
		const allowedOrigin = process.env.CORS_ALLOWED_ORIGIN || '*';
		return [
			{
				source: '/api/:path*',
				headers: [
					{ key: 'Access-Control-Allow-Origin', value: allowedOrigin },
					{ key: 'Access-Control-Allow-Methods', value: 'GET,POST,OPTIONS' },
					{ key: 'Access-Control-Allow-Headers', value: 'Content-Type,Authorization' },
				],
			},
		];
	},

	async rewrites() {
		const isDocker = process.env.IS_DOCKER === 'true';
		return [
			{
				source: '/api/song/:path*',
				destination: isDocker ? 'http://song:8080/:path*' : 'http://localhost:8080/:path*',
			},
			{
				source: '/api/lyric/:path*',
				destination: isDocker ? 'http://lyric:3030/:path*' : 'http://localhost:3030/:path*',
			},
			{
				source: '/api/lectern/:path*',
				destination: isDocker ? 'http://lectern:3031/:path*' : 'http://localhost:3031/:path*',
			},
			{
				source: '/api/score/:path*',
				destination: isDocker ? 'http://score:8087/:path*' : 'http://localhost:8087/:path*',
			},
		];
	},
};
