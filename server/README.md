# Clippster Server

A Phoenix API server that provides wallet-authenticated content management and AI tool platform backend services. This is the server component for the Clippster desktop application.

## Overview

**Clippster Server** is a Phoenix 1.8 API backend that handles user authentication via Solana wallet signatures, content management, AI service integration, and credit system management. It serves as the backend for the Clippster desktop application.

## Technology Stack

- **Phoenix 1.8** - Modern web framework for Elixir
- **Ecto 3.13** - Database ORM and query layer
- **PostgreSQL** - Primary database for user data and application state
- **Bandit 1.5** - High-performance HTTP server
- **JWT (Joken)** - Token-based authentication
- **ED25519** - Cryptographic signature verification for Solana wallets

### Key Dependencies

- **joken** - JWT token generation and validation
- **ed25519** - Solana wallet signature verification
- **base58** - Solana address encoding/decoding
- **cachex** - In-memory caching for challenges and sessions
- **cors_plug** - Cross-origin resource sharing
- **httpoison/finch** - HTTP clients for external API calls
- **swoosh** - Email sending capabilities
- **dotenvy** - Environment variable management

## Development

### Shared news ingestion

News reads, searches, and AI context use stored server articles; clients cannot
trigger provider requests. The server checks ingestion eligibility every 25 minutes
(or sooner when the next budget slot opens). With the current 25-request/day plan,
it reserves one request as headroom and spaces the other 24 slightly over an hour
apart. A provider fetch every 25 minutes would require about 58 requests/day.

Set `THENEWSAPI_KEY` on the server. `THENEWSAPI_DAILY_REQUEST_LIMIT` defaults to
`25`; only increase it when the actual provider allowance increases. The provider's
default response limit supplies the maximum articles permitted by the plan (three
on Free). No extra pagination or per-client upstream searches are performed.

Coverage rotates all supported news categories and focused finance/economics,
stocks/company events, and crypto searches. With three articles per request, the
ceiling is 72 article results/day before duplicates, not exhaustive topic coverage.
Articles are deduplicated by provider UUID and retained for 24 hours.

Run migrations before starting the server. Database-backed reservations count
failed attempts too, survive restarts, and serialize requests across replicas
sharing the database and API key. Keep that key exclusive to this collector:
requests made by other systems or an older deployment are outside its budget.
Provider authentication/quota/access errors pause collection for 24 hours;
cached reads remain available. No live market quotes or sports-score data are
provided by this article integration.

### Prerequisites

- Elixir 1.15+
- Erlang/OTP 25+
- PostgreSQL 12+
- Node.js (for assets, if needed)

### Getting Started

```bash
# Install dependencies and setup database
mix setup

# Start Phoenix endpoint (http://localhost:4000)
mix phx.server

# Or start with interactive shell
iex -S mix phx.server
```

### Available Commands

```bash
# Database operations
mix ecto.create          # Create database
mix ecto.migrate         # Run migrations
mix ecto.reset          # Drop and recreate database

# Development
mix phx.server          # Start development server
mix test                # Run tests
mix precommit           # Run pre-commit checks (compile, format, test)

# Code Quality
mix format              # Format code
mix deps.clean --unused # Clean unused dependencies
```

## Configuration

### Database

- **Development**: PostgreSQL on localhost:5432
- **Credentials**: postgres/postgres
- **Database**: clippster_server_dev

### Environment Variables

Required environment variables:

- `JWT_SECRET` - Secret key for JWT token signing (development fallback provided)
- `DOMAIN` - Application domain (defaults to "localhost" in development)

Optional environment variables:

- `PAYMENT_ADDRESS` - Solana wallet address for receiving payments
- `ALCHEMY_API_KEY` - API key for Alchemy price service
- `SOLANA_RPC_URL` - Solana RPC endpoint URL (defaults to public mainnet)

**Note**: The public Solana RPC endpoint has rate limits. For production, use dedicated providers like:
- Helius (https://helius.dev)
- Alchemy (https://alchemy.com)
- QuickNode (https://quicknode.com)

## Project Structure

```
server/
├── lib/
│   ├── clippster_server/           # Main application modules
│   │   ├── accounts/              # User account management
│   │   ├── auth/                  # Authentication utilities
│   │   ├── ai/                    # AI service integrations
│   │   ├── credits/               # Credit system
│   │   └── web/                   # Web interface layer
│   │       ├── controllers/       # API controllers
│   │       ├── plugs/            # Authentication and authorization plugs
│   │       └── router.ex         # API routing configuration
├── priv/
│   └── repo/
│       └── migrations/            # Database schema migrations
├── config/                       # Configuration files
└── test/                         # Test files
```

## API Endpoints

### Authentication
- `POST /api/auth/challenge` - Generate authentication challenge
- `POST /api/auth/verify` - Verify wallet signature and issue JWT
- `GET /api/auth/me` - Get current user information

### Credits & Payments
- `GET /api/credits/balance` - Get user credit balance
- `POST /api/payment/solana` - Process Solana payments

### Clips & Content
- `GET /api/clips` - List user clips
- `POST /api/clips` - Create new clip
- `PUT /api/clips/:id` - Update clip
- `DELETE /api/clips/:id` - Delete clip

### Administration
- `GET /api/admin/users` - List all users (admin only)
- `POST /api/bug-reports` - Submit bug reports

## Core Systems

### Wallet Authentication
- **Challenge-Response**: Server generates nonce challenge → Client signs with Solana wallet → Server verifies ED25519 signature
- **JWT Tokens**: 7-day expiration tokens for authenticated sessions
- **Security**: Prevents replay attacks with time-bound challenges

### Credit System
- **User Credits**: Track usage credits for AI services
- **Transactions**: Record credit purchases and consumption
- **Processing Jobs**: Track async operations that consume credits

### AI Integration
- **OpenRouter API**: AI model integration for content generation
- **Whisper API**: Audio transcription services
- **System Prompts**: Configurable AI behavior and responses

### Content Validation
- **Clip Validation**: Comprehensive validation for generated content
- **Asset Processing**: Handle file uploads and media processing

## Security Features

- **CORS Configuration**: Configured for Tauri and development origins
- **Request Size Limits**: Bandit configured for large file uploads
- **Authentication Guards**: Protected routes require valid JWT tokens
- **Authorization**: Role-based access control for admin functions
- **Input Validation**: Comprehensive parameter validation

## Development Features

- **Live Dashboard**: Phoenix Live Dashboard for monitoring
- **Hot Reloading**: Automatic code reloading in development
- **Debug Mode**: Enhanced error reporting and debugging
- **WebSocket Support**: Real-time communication capabilities

## Testing

```bash
# Run all tests
mix test

# Run specific test files
mix test test/clippster_server/accounts_test.exs

# Run with coverage
mix test --cover
```

## Production Deployment

- Use environment variables for all sensitive configuration
- Ensure proper JWT secret is set
- Configure production database connection
- Set up proper logging and monitoring
- Use reverse proxy (nginx/caddy) for SSL termination

## Campaign analytics

1. Run the production repository migrations before starting the updated campaign worker. Deploy the API and both admin clients together.
2. In Resend, use a verified marketing domain for campaigns. Set `MARKETING_FROM_EMAIL` to an address on that domain. Leaving it empty uses the existing support sender. Tracking settings apply to the entire sending domain, including any account emails sent from it.
3. In the domain's Configure tab, enable open and click tracking. Configure a branded tracking domain and verify its DNS record if using one.
4. Register `https://api.clippster.app/api/resend/webhook` in Resend for `email.delivered`, `email.bounced`, `email.complained`, `email.opened` and `email.clicked`. Set the API runtime secret `RESEND_WEBHOOK_SECRET` to the endpoint signing secret including its `whsec_` prefix. Restart the API. The proxy must preserve the raw body and Svix headers.
5. Send a real campaign to a controlled inbox. Preview sends have no campaign recipient record. Open and click through, check for HTTP 204 responses in Resend, then refresh **Admin → Messaging → Campaign analytics**. Confirm the intended recipient appears under Opened and Clicked. Replaying the same webhook should leave the counts unchanged.

The report matches personal accounts and positive-value subscriptions or confirmed credit purchases by email for 30 days after each send. Overlapping campaigns can match the same purchase. Recorded value may include renewals and pre-discount plan prices. Use redemptions for direct offer attribution. Earlier sends without saved provider IDs have no webhook history. Opening a tracking pixel does not establish that a person read the email.

## Related Repositories

- **Frontend**: Tauri + Vue desktop client (located in `../client/`)
- **Monorepo**: Root project configuration and scripts

## Learn More

- **Phoenix Framework**: https://www.phoenixframework.org/
- **Phoenix Docs**: https://hexdocs.pm/phoenix
- **Ecto Docs**: https://hexdocs.pm/ecto
- **Elixir Forum**: https://elixirforum.com/c/phoenix-forum
