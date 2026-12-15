using Microsoft.Data.SqlClient;

namespace EComplaint.Api.Repositories;

public class DatabaseConnectionFactory
{
    private readonly string _connectionString;

    public DatabaseConnectionFactory(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Connection string 'DefaultConnection' was not found.");
    }

    public SqlConnection CreateConnection()
    {
        return new SqlConnection(_connectionString);
    }

    public async Task TestConnectionAsync()
    {
        await using var connection = CreateConnection();
        await connection.OpenAsync();
    }
}